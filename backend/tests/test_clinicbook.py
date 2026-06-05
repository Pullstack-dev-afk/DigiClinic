"""ClinicBook API tests - covers auth, clinics, services, appointments, chat, subscription."""
import os
import uuid
import time
from datetime import datetime, timezone, timedelta
import pytest
import requests

BASE_URL = os.environ.get('EXPO_PUBLIC_BACKEND_URL', 'https://healthcare-reserve-4.preview.emergentagent.com').rstrip('/')
API = f"{BASE_URL}/api"

RUN_ID = uuid.uuid4().hex[:8]
CLIENT_EMAIL = f"TEST_client_{RUN_ID}@example.com"
CLINIC_EMAIL = f"TEST_clinic_{RUN_ID}@example.com"
PASSWORD = "testpass123"

state = {}


@pytest.fixture(scope="module")
def s():
    return requests.Session()


# ---- Health & seed ----
def test_seed_demo(s):
    r = s.post(f"{API}/seed/demo", timeout=30)
    assert r.status_code == 200, r.text


def test_list_clinics_after_seed(s):
    r = s.get(f"{API}/clinics", timeout=15)
    assert r.status_code == 200
    data = r.json()
    assert isinstance(data, list) and len(data) >= 3
    state['some_clinic_id'] = data[0]['id']


def test_clinics_filter_q(s):
    r = s.get(f"{API}/clinics", params={'q': 'Dental'}, timeout=15)
    assert r.status_code == 200
    assert any('dental' in (c['name'] + c['specialty']).lower() for c in r.json())


def test_clinics_filter_specialty(s):
    r = s.get(f"{API}/clinics", params={'specialty': 'Dermatology'}, timeout=15)
    assert r.status_code == 200
    data = r.json()
    assert all(c['specialty'].lower() == 'dermatology' for c in data)


# ---- Auth ----
def test_register_client(s):
    r = s.post(f"{API}/auth/register", json={
        'email': CLIENT_EMAIL, 'password': PASSWORD,
        'name': 'TEST Client', 'role': 'client'
    }, timeout=15)
    assert r.status_code == 200, r.text
    j = r.json()
    assert j['user']['role'] == 'client'
    state['client_token'] = j['token']
    state['client_id'] = j['user']['id']


def test_register_clinic(s):
    r = s.post(f"{API}/auth/register", json={
        'email': CLINIC_EMAIL, 'password': PASSWORD,
        'name': 'TEST Clinic', 'role': 'clinic',
        'specialty': 'Dental', 'city': 'Testville', 'country': 'Testland'
    }, timeout=15)
    assert r.status_code == 200, r.text
    j = r.json()
    state['clinic_token'] = j['token']
    state['clinic_user_id'] = j['user']['id']


def test_login_client(s):
    r = s.post(f"{API}/auth/login", json={'email': CLIENT_EMAIL, 'password': PASSWORD}, timeout=15)
    assert r.status_code == 200
    assert r.json()['user']['email'] == CLIENT_EMAIL.lower()


def test_login_bad_password(s):
    r = s.post(f"{API}/auth/login", json={'email': CLIENT_EMAIL, 'password': 'wrong'}, timeout=15)
    assert r.status_code == 401


def test_auth_me_client(s):
    r = s.get(f"{API}/auth/me", headers={'Authorization': f"Bearer {state['client_token']}"}, timeout=15)
    assert r.status_code == 200
    assert r.json()['role'] == 'client'


def test_clinic_me(s):
    r = s.get(f"{API}/clinic/me", headers={'Authorization': f"Bearer {state['clinic_token']}"}, timeout=15)
    assert r.status_code == 200
    j = r.json()
    state['my_clinic_id'] = j['id']
    assert j['subscription_status'] in ('trial', 'active')


# ---- Services ----
def test_create_service(s):
    r = s.post(f"{API}/clinic/services",
               headers={'Authorization': f"Bearer {state['clinic_token']}"},
               json={'name': 'TEST Cleaning', 'price': 99.5, 'duration_minutes': 30}, timeout=15)
    assert r.status_code == 200, r.text
    j = r.json()
    state['service_id'] = j['id']
    assert j['name'] == 'TEST Cleaning'
    assert j['clinic_id'] == state['my_clinic_id']


def test_list_clinic_services(s):
    r = s.get(f"{API}/clinics/{state['my_clinic_id']}/services", timeout=15)
    assert r.status_code == 200
    assert any(svc['id'] == state['service_id'] for svc in r.json())


# ---- Appointments ----
def test_create_appointment(s):
    sched = (datetime.now(timezone.utc) + timedelta(days=2)).isoformat()
    r = s.post(f"{API}/appointments",
               headers={'Authorization': f"Bearer {state['client_token']}"},
               json={'clinic_id': state['my_clinic_id'], 'service_id': state['service_id'],
                     'scheduled_at': sched, 'notes': 'TEST booking'}, timeout=15)
    assert r.status_code == 200, r.text
    j = r.json()
    state['appt_id'] = j['id']
    assert j['status'] == 'pending'
    assert j['service_name'] == 'TEST Cleaning'
    assert j['price'] == 99.5


def test_list_my_appointments_client(s):
    r = s.get(f"{API}/appointments/mine",
              headers={'Authorization': f"Bearer {state['client_token']}"}, timeout=15)
    assert r.status_code == 200
    assert any(a['id'] == state['appt_id'] for a in r.json())


def test_clinic_accepts_appt(s):
    r = s.patch(f"{API}/appointments/{state['appt_id']}",
                headers={'Authorization': f"Bearer {state['clinic_token']}"},
                json={'status': 'accepted'}, timeout=15)
    assert r.status_code == 200, r.text
    assert r.json()['status'] == 'accepted'


def test_client_cannot_accept(s):
    r = s.patch(f"{API}/appointments/{state['appt_id']}",
                headers={'Authorization': f"Bearer {state['client_token']}"},
                json={'status': 'accepted'}, timeout=15)
    assert r.status_code == 400


def test_client_cancels_appt(s):
    r = s.patch(f"{API}/appointments/{state['appt_id']}",
                headers={'Authorization': f"Bearer {state['client_token']}"},
                json={'status': 'cancelled'}, timeout=15)
    assert r.status_code == 200
    assert r.json()['status'] == 'cancelled'


# ---- Chat ----
def test_open_conversation(s):
    r = s.post(f"{API}/conversations/open",
               params={'clinic_id': state['my_clinic_id']},
               headers={'Authorization': f"Bearer {state['client_token']}"}, timeout=15)
    assert r.status_code == 200, r.text
    state['conv_id'] = r.json()['id']


def test_send_message_client(s):
    r = s.post(f"{API}/messages",
               headers={'Authorization': f"Bearer {state['client_token']}"},
               json={'conversation_id': state['conv_id'], 'text': 'Hello from TEST client'}, timeout=15)
    assert r.status_code == 200
    assert r.json()['sender_role'] == 'client'


def test_send_message_clinic(s):
    r = s.post(f"{API}/messages",
               headers={'Authorization': f"Bearer {state['clinic_token']}"},
               json={'conversation_id': state['conv_id'], 'text': 'Reply from TEST clinic'}, timeout=15)
    assert r.status_code == 200


def test_list_messages(s):
    r = s.get(f"{API}/conversations/{state['conv_id']}/messages",
              headers={'Authorization': f"Bearer {state['client_token']}"}, timeout=15)
    assert r.status_code == 200
    msgs = r.json()
    assert len(msgs) >= 2
    assert msgs[0]['created_at'] <= msgs[-1]['created_at']


def test_unauthorized_conv(s):
    # Random client cannot read this conv
    other = f"TEST_other_{RUN_ID}@example.com"
    r = requests.post(f"{API}/auth/register", json={
        'email': other, 'password': PASSWORD, 'name': 'Other', 'role': 'client'}, timeout=15)
    tok = r.json()['token']
    r = requests.get(f"{API}/conversations/{state['conv_id']}/messages",
                     headers={'Authorization': f"Bearer {tok}"}, timeout=15)
    assert r.status_code == 403


# ---- Subscription ----
def test_subscription_confirm(s):
    r = s.post(f"{API}/clinic/subscription/confirm",
               headers={'Authorization': f"Bearer {state['clinic_token']}"}, timeout=15)
    assert r.status_code == 200
    j = r.json()
    assert j['subscription_status'] == 'active'
    paid_until = datetime.fromisoformat(j['paid_until'].replace('Z', '+00:00'))
    delta_days = (paid_until - datetime.now(timezone.utc)).days
    assert 28 <= delta_days <= 31


def test_clinic_me_after_pay(s):
    r = s.get(f"{API}/clinic/me", headers={'Authorization': f"Bearer {state['clinic_token']}"}, timeout=15)
    assert r.status_code == 200
    assert r.json()['subscription_status'] == 'active'


def test_delete_service(s):
    r = s.delete(f"{API}/clinic/services/{state['service_id']}",
                 headers={'Authorization': f"Bearer {state['clinic_token']}"}, timeout=15)
    assert r.status_code == 200
    r2 = s.get(f"{API}/clinics/{state['my_clinic_id']}/services", timeout=15)
    assert not any(svc['id'] == state['service_id'] for svc in r2.json())
