"""Paywall enforcement tests:
Trial->writes OK, /api/dev/expire-trial flips to expired, all clinic write endpoints
must return 402, confirm payment flips back to active, writes succeed again.
"""
import os
import uuid
from datetime import datetime, timezone, timedelta
import pytest
import requests

BASE_URL = os.environ.get('EXPO_PUBLIC_BACKEND_URL', 'https://healthcare-reserve-4.preview.emergentagent.com').rstrip('/')
API = f"{BASE_URL}/api"

RUN_ID = uuid.uuid4().hex[:8]
CLINIC_EMAIL = f"TEST_paywall_clinic_{RUN_ID}@example.com"
CLIENT_EMAIL = f"TEST_paywall_client_{RUN_ID}@example.com"
PWD = "testpass123"

state = {}


@pytest.fixture(scope="module")
def s():
    return requests.Session()


def _auth(token):
    return {'Authorization': f'Bearer {token}'}


# ---- Setup: register clinic + client, create initial service while in trial ----
def test_register_clinic_trial(s):
    r = s.post(f"{API}/auth/register", json={
        'email': CLINIC_EMAIL, 'password': PWD, 'name': 'TEST Paywall Clinic',
        'role': 'clinic', 'specialty': 'Dental', 'city': 'Testville'
    }, timeout=15)
    assert r.status_code == 200, r.text
    j = r.json()
    state['clinic_token'] = j['token']
    state['clinic_user_id'] = j['user']['id']


def test_register_client(s):
    r = s.post(f"{API}/auth/register", json={
        'email': CLIENT_EMAIL, 'password': PWD, 'name': 'TEST Paywall Client',
        'role': 'client'
    }, timeout=15)
    assert r.status_code == 200, r.text
    state['client_token'] = r.json()['token']


def test_trial_status_initial(s):
    r = s.get(f"{API}/clinic/me", headers=_auth(state['clinic_token']), timeout=15)
    assert r.status_code == 200
    j = r.json()
    state['clinic_id'] = j['id']
    assert j['subscription_status'] == 'trial', f"Expected trial, got {j['subscription_status']}"


def test_trial_can_create_service(s):
    r = s.post(f"{API}/clinic/services", headers=_auth(state['clinic_token']),
               json={'name': 'TEST Trial Service', 'price': 50.0, 'duration_minutes': 30}, timeout=15)
    assert r.status_code == 200, r.text
    state['service_id'] = r.json()['id']


def test_trial_can_patch_profile(s):
    r = s.patch(f"{API}/clinic/me", headers=_auth(state['clinic_token']),
                json={'description': 'TEST description during trial'}, timeout=15)
    assert r.status_code == 200, r.text
    assert r.json()['description'] == 'TEST description during trial'


def test_trial_clinic_visible_in_listing(s):
    r = s.get(f"{API}/clinics", timeout=15)
    assert r.status_code == 200
    assert any(c['id'] == state['clinic_id'] for c in r.json()), \
        "Trial clinic should appear in public /clinics listing"


# Create an appointment + conversation while still in trial, used later for 402 tests
def test_setup_appointment_and_conv(s):
    sched = (datetime.now(timezone.utc) + timedelta(days=3)).isoformat()
    r = s.post(f"{API}/appointments", headers=_auth(state['client_token']),
               json={'clinic_id': state['clinic_id'], 'service_id': state['service_id'],
                     'scheduled_at': sched, 'notes': 'TEST'}, timeout=15)
    assert r.status_code == 200, r.text
    state['appt_id'] = r.json()['id']
    r = s.post(f"{API}/conversations/open", params={'clinic_id': state['clinic_id']},
               headers=_auth(state['client_token']), timeout=15)
    assert r.status_code == 200, r.text
    state['conv_id'] = r.json()['id']


# ---- Expire trial ----
def test_dev_expire_trial(s):
    r = s.post(f"{API}/dev/expire-trial", headers=_auth(state['clinic_token']), timeout=15)
    assert r.status_code == 200, r.text


def test_clinic_me_shows_expired(s):
    r = s.get(f"{API}/clinic/me", headers=_auth(state['clinic_token']), timeout=15)
    assert r.status_code == 200
    assert r.json()['subscription_status'] == 'expired'


def test_expired_clinic_hidden_from_listing(s):
    r = s.get(f"{API}/clinics", timeout=15)
    assert r.status_code == 200
    assert not any(c['id'] == state['clinic_id'] for c in r.json()), \
        "Expired clinic should NOT appear in public /clinics listing"


# ---- 402 on all clinic write endpoints ----
def test_expired_post_service_402(s):
    r = s.post(f"{API}/clinic/services", headers=_auth(state['clinic_token']),
               json={'name': 'TEST Blocked', 'price': 10, 'duration_minutes': 15}, timeout=15)
    assert r.status_code == 402, f"Expected 402, got {r.status_code}: {r.text}"


def test_expired_patch_clinic_me_402(s):
    r = s.patch(f"{API}/clinic/me", headers=_auth(state['clinic_token']),
                json={'bio': 'should be blocked'}, timeout=15)
    assert r.status_code == 402, f"Expected 402, got {r.status_code}: {r.text}"


def test_expired_delete_service_402(s):
    r = s.delete(f"{API}/clinic/services/{state['service_id']}",
                 headers=_auth(state['clinic_token']), timeout=15)
    assert r.status_code == 402, f"Expected 402, got {r.status_code}: {r.text}"


def test_expired_clinic_message_402(s):
    r = s.post(f"{API}/messages", headers=_auth(state['clinic_token']),
               json={'conversation_id': state['conv_id'], 'text': 'blocked reply'}, timeout=15)
    assert r.status_code == 402, f"Expected 402, got {r.status_code}: {r.text}"


def test_expired_clinic_patch_appointment_402(s):
    r = s.patch(f"{API}/appointments/{state['appt_id']}",
                headers=_auth(state['clinic_token']),
                json={'status': 'accepted'}, timeout=15)
    assert r.status_code == 402, f"Expected 402, got {r.status_code}: {r.text}"


# Client must NOT be blocked by clinic paywall
def test_client_not_blocked_by_clinic_paywall(s):
    r = s.post(f"{API}/messages", headers=_auth(state['client_token']),
               json={'conversation_id': state['conv_id'], 'text': 'client still talks'}, timeout=15)
    assert r.status_code == 200, r.text
    # Client patching their own appointment (cancel) should be allowed even if clinic expired
    r = s.patch(f"{API}/appointments/{state['appt_id']}", headers=_auth(state['client_token']),
                json={'status': 'cancelled'}, timeout=15)
    assert r.status_code == 200, r.text


# Read-only endpoints should still work for the expired clinic owner
def test_expired_clinic_can_read_me(s):
    r = s.get(f"{API}/clinic/me", headers=_auth(state['clinic_token']), timeout=15)
    assert r.status_code == 200


# ---- Subscription confirm still works while expired ----
def test_subscription_confirm_while_expired(s):
    r = s.post(f"{API}/clinic/subscription/confirm",
               headers=_auth(state['clinic_token']), timeout=15)
    assert r.status_code == 200, r.text
    j = r.json()
    assert j['subscription_status'] == 'active'
    paid_until = datetime.fromisoformat(j['paid_until'].replace('Z', '+00:00'))
    delta = (paid_until - datetime.now(timezone.utc)).days
    assert 28 <= delta <= 31, f"paid_until should extend ~30 days, got {delta}"


def test_writes_succeed_after_confirm(s):
    # PATCH profile
    r = s.patch(f"{API}/clinic/me", headers=_auth(state['clinic_token']),
                json={'bio': 'TEST bio after pay'}, timeout=15)
    assert r.status_code == 200, r.text
    # POST service
    r = s.post(f"{API}/clinic/services", headers=_auth(state['clinic_token']),
               json={'name': 'TEST Post-Pay Service', 'price': 75.0, 'duration_minutes': 45}, timeout=15)
    assert r.status_code == 200, r.text
    new_svc_id = r.json()['id']
    # DELETE service
    r = s.delete(f"{API}/clinic/services/{new_svc_id}",
                 headers=_auth(state['clinic_token']), timeout=15)
    assert r.status_code == 200, r.text


def test_active_clinic_back_in_listing(s):
    r = s.get(f"{API}/clinics", timeout=15)
    assert r.status_code == 200
    assert any(c['id'] == state['clinic_id'] for c in r.json()), \
        "After payment confirm, active clinic must reappear in listing"
