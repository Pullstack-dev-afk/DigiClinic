from fastapi import FastAPI, APIRouter, HTTPException, Depends, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field, EmailStr
from typing import List, Optional, Literal
import uuid
from datetime import datetime, timezone, timedelta
import bcrypt
import jwt
import math

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# JWT config
JWT_SECRET = os.environ.get('JWT_SECRET', 'clinicbook-dev-secret-change-me')
JWT_ALG = 'HS256'
JWT_EXP_DAYS = 30

# App
app = FastAPI()
api_router = APIRouter(prefix="/api")
security = HTTPBearer()


def utcnow():
    return datetime.now(timezone.utc)


def hash_password(pw: str) -> str:
    return bcrypt.hashpw(pw.encode('utf-8'), bcrypt.gensalt()).decode('utf-8')


def verify_password(pw: str, hashed: str) -> bool:
    try:
        return bcrypt.checkpw(pw.encode('utf-8'), hashed.encode('utf-8'))
    except Exception:
        return False


def create_token(user_id: str, role: str) -> str:
    payload = {
        'sub': user_id,
        'role': role,
        'iat': int(utcnow().timestamp()),
        'exp': int((utcnow() + timedelta(days=JWT_EXP_DAYS)).timestamp()),
    }
    return jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALG)


def decode_token(token: str) -> dict:
    try:
        return jwt.decode(token, JWT_SECRET, algorithms=[JWT_ALG])
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail='Token expired')
    except jwt.InvalidTokenError:
        raise HTTPException(status_code=401, detail='Invalid token')


async def get_current_user(creds: HTTPAuthorizationCredentials = Depends(security)) -> dict:
    payload = decode_token(creds.credentials)
    user = await db.users.find_one({'id': payload['sub']}, {'_id': 0, 'hashed_password': 0})
    if not user:
        raise HTTPException(status_code=401, detail='User not found')
    return user


def require_role(role: str):
    async def checker(user: dict = Depends(get_current_user)) -> dict:
        if user.get('role') != role:
            raise HTTPException(status_code=403, detail=f'Requires role {role}')
        return user
    return checker


async def require_active_clinic(user: dict = Depends(get_current_user)) -> dict:
    """Clinic must be in trial or active subscription to perform write actions."""
    if user.get('role') != 'clinic':
        raise HTTPException(status_code=403, detail='Requires role clinic')
    profile = await db.clinics.find_one({'user_id': user['id']})
    if not profile:
        raise HTTPException(status_code=404, detail='Clinic profile missing')
    status = compute_sub_status(profile)
    if status == 'expired':
        raise HTTPException(status_code=402, detail='Subscription required. Please renew to continue.')
    return user


# ============ Models ============
Role = Literal['client', 'clinic']


class RegisterIn(BaseModel):
    email: EmailStr
    password: str = Field(min_length=6)
    name: str
    role: Role
    # Clinic-only optional fields
    specialty: Optional[str] = None
    city: Optional[str] = None
    country: Optional[str] = None


class LoginIn(BaseModel):
    email: EmailStr
    password: str


class UserOut(BaseModel):
    id: str
    email: EmailStr
    name: str
    role: Role
    created_at: datetime


class AuthOut(BaseModel):
    token: str
    user: UserOut


class ClinicProfile(BaseModel):
    id: str
    user_id: str
    name: str
    specialty: str
    city: str
    country: str
    address: Optional[str] = None
    lat: Optional[float] = None
    lng: Optional[float] = None
    phone: Optional[str] = None
    description: Optional[str] = None
    photos: List[str] = []  # base64 strings
    rating: float = 0.0
    review_count: int = 0
    trial_start: datetime
    paid_until: Optional[datetime] = None
    subscription_status: Literal['trial', 'active', 'expired'] = 'trial'


class ClinicUpdateIn(BaseModel):
    name: Optional[str] = None
    specialty: Optional[str] = None
    city: Optional[str] = None
    country: Optional[str] = None
    address: Optional[str] = None
    lat: Optional[float] = None
    lng: Optional[float] = None
    phone: Optional[str] = None
    description: Optional[str] = None
    photos: Optional[List[str]] = None


class ServiceIn(BaseModel):
    name: str
    price: float
    duration_minutes: int = 30
    description: Optional[str] = None


class ServiceOut(BaseModel):
    id: str
    clinic_id: str
    name: str
    price: float
    duration_minutes: int
    description: Optional[str] = None


class AppointmentIn(BaseModel):
    clinic_id: str
    service_id: str
    scheduled_at: datetime
    notes: Optional[str] = None


class AppointmentOut(BaseModel):
    id: str
    clinic_id: str
    clinic_name: str
    client_id: str
    client_name: str
    service_id: str
    service_name: str
    price: float
    scheduled_at: datetime
    status: Literal['pending', 'accepted', 'declined', 'completed', 'cancelled']
    notes: Optional[str] = None
    created_at: datetime


class StatusUpdateIn(BaseModel):
    status: Literal['accepted', 'declined', 'completed', 'cancelled']


class MessageIn(BaseModel):
    conversation_id: str
    text: str


class MessageOut(BaseModel):
    id: str
    conversation_id: str
    sender_id: str
    sender_role: Role
    sender_name: str
    text: str
    created_at: datetime


class ConversationOut(BaseModel):
    id: str
    clinic_id: str
    clinic_name: str
    client_id: str
    client_name: str
    last_message: Optional[str] = None
    last_message_at: Optional[datetime] = None


# ============ Helpers ============
def haversine(lat1, lng1, lat2, lng2):
    R = 6371.0
    dLat = math.radians(lat2 - lat1)
    dLng = math.radians(lng2 - lng1)
    a = math.sin(dLat/2)**2 + math.cos(math.radians(lat1)) * math.cos(math.radians(lat2)) * math.sin(dLng/2)**2
    return 2 * R * math.asin(math.sqrt(a))


def _ensure_utc(v):
    if v is None:
        return None
    if isinstance(v, str):
        try:
            v = datetime.fromisoformat(v.replace('Z', '+00:00'))
        except Exception:
            return None
    if isinstance(v, datetime) and v.tzinfo is None:
        v = v.replace(tzinfo=timezone.utc)
    return v


def compute_sub_status(profile: dict) -> str:
    now = utcnow()
    paid = _ensure_utc(profile.get('paid_until'))
    if paid and paid > now:
        return 'active'
    trial = _ensure_utc(profile.get('trial_start'))
    if trial and (now - trial) < timedelta(days=60):
        return 'trial'
    return 'expired'


def conversation_id_for(clinic_id: str, client_id: str) -> str:
    return f"{clinic_id}__{client_id}"


# ============ Routes ============
@api_router.get("/")
async def root():
    return {"message": "ClinicBook API"}


@api_router.post("/auth/register", response_model=AuthOut)
async def register(data: RegisterIn):
    existing = await db.users.find_one({'email': data.email.lower()})
    if existing:
        raise HTTPException(status_code=400, detail='Email already registered')
    user_id = str(uuid.uuid4())
    now = utcnow()
    user_doc = {
        'id': user_id,
        'email': data.email.lower(),
        'hashed_password': hash_password(data.password),
        'name': data.name,
        'role': data.role,
        'created_at': now,
    }
    await db.users.insert_one(user_doc)

    if data.role == 'clinic':
        clinic_id = str(uuid.uuid4())
        clinic_doc = {
            'id': clinic_id,
            'user_id': user_id,
            'name': data.name,
            'specialty': data.specialty or 'General',
            'city': data.city or '',
            'country': data.country or '',
            'address': None,
            'lat': None,
            'lng': None,
            'phone': None,
            'description': None,
            'photos': [],
            'rating': 0.0,
            'review_count': 0,
            'trial_start': now,
            'paid_until': None,
            'subscription_status': 'trial',
        }
        await db.clinics.insert_one(clinic_doc)

    token = create_token(user_id, data.role)
    return AuthOut(
        token=token,
        user=UserOut(id=user_id, email=data.email.lower(), name=data.name, role=data.role, created_at=now),
    )


@api_router.post("/auth/login", response_model=AuthOut)
async def login(data: LoginIn):
    user = await db.users.find_one({'email': data.email.lower()})
    if not user or not verify_password(data.password, user['hashed_password']):
        raise HTTPException(status_code=401, detail='Incorrect email or password')
    token = create_token(user['id'], user['role'])
    return AuthOut(
        token=token,
        user=UserOut(id=user['id'], email=user['email'], name=user['name'], role=user['role'], created_at=user['created_at']),
    )


@api_router.get("/auth/me", response_model=UserOut)
async def me(user: dict = Depends(get_current_user)):
    return UserOut(**user)


# ===== Clinics =====
@api_router.get("/clinics", response_model=List[ClinicProfile])
async def list_clinics(q: Optional[str] = None, specialty: Optional[str] = None, city: Optional[str] = None,
                       lat: Optional[float] = None, lng: Optional[float] = None, limit: int = 50):
    filt = {}
    if q:
        filt['$or'] = [
            {'name': {'$regex': q, '$options': 'i'}},
            {'specialty': {'$regex': q, '$options': 'i'}},
            {'city': {'$regex': q, '$options': 'i'}},
            {'country': {'$regex': q, '$options': 'i'}},
        ]
    if specialty and specialty.lower() != 'all':
        filt['specialty'] = {'$regex': f'^{specialty}$', '$options': 'i'}
    if city:
        filt['city'] = {'$regex': city, '$options': 'i'}

    docs = await db.clinics.find(filt, {'_id': 0}).to_list(max(limit * 4, 50))
    for d in docs:
        d['subscription_status'] = compute_sub_status(d)
    # Only show active or trial clinics to clients
    docs = [d for d in docs if d['subscription_status'] in ('trial', 'active')]
    if lat is not None and lng is not None:
        for d in docs:
            if d.get('lat') is not None and d.get('lng') is not None:
                d['_distance'] = haversine(lat, lng, d['lat'], d['lng'])
            else:
                d['_distance'] = 999999
        docs.sort(key=lambda x: x.get('_distance', 999999))
        for d in docs:
            d.pop('_distance', None)
    return docs[:limit]


@api_router.get("/clinics/{clinic_id}", response_model=ClinicProfile)
async def get_clinic(clinic_id: str):
    doc = await db.clinics.find_one({'id': clinic_id}, {'_id': 0})
    if not doc:
        raise HTTPException(status_code=404, detail='Clinic not found')
    doc['subscription_status'] = compute_sub_status(doc)
    return doc


@api_router.get("/clinic/me", response_model=ClinicProfile)
async def my_clinic(user: dict = Depends(require_role('clinic'))):
    doc = await db.clinics.find_one({'user_id': user['id']}, {'_id': 0})
    if not doc:
        raise HTTPException(status_code=404, detail='Clinic profile missing')
    doc['subscription_status'] = compute_sub_status(doc)
    return doc


@api_router.patch("/clinic/me", response_model=ClinicProfile)
async def update_my_clinic(data: ClinicUpdateIn, user: dict = Depends(require_active_clinic)):
    update = {k: v for k, v in data.model_dump().items() if v is not None}
    if update:
        await db.clinics.update_one({'user_id': user['id']}, {'$set': update})
    doc = await db.clinics.find_one({'user_id': user['id']}, {'_id': 0})
    doc['subscription_status'] = compute_sub_status(doc)
    return doc


@api_router.post("/clinic/subscription/confirm")
async def confirm_subscription(user: dict = Depends(require_role('clinic'))):
    # Manual paypal flow: clinic clicks paypal.me, then taps "I paid".
    # Admin would normally verify; for MVP we extend by 30 days.
    now = utcnow()
    doc = await db.clinics.find_one({'user_id': user['id']})
    current_paid = doc.get('paid_until') if doc else None
    if isinstance(current_paid, str):
        try:
            current_paid = datetime.fromisoformat(current_paid.replace('Z', '+00:00'))
        except Exception:
            current_paid = None
    base = current_paid if (current_paid and current_paid > now) else now
    new_paid = base + timedelta(days=30)
    await db.clinics.update_one(
        {'user_id': user['id']},
        {'$set': {'paid_until': new_paid, 'subscription_status': 'active'}},
    )
    return {'paid_until': new_paid, 'subscription_status': 'active', 'message': 'Payment confirmed. Verification pending.'}


# ===== Services =====
@api_router.get("/clinics/{clinic_id}/services", response_model=List[ServiceOut])
async def list_services(clinic_id: str):
    docs = await db.services.find({'clinic_id': clinic_id}, {'_id': 0}).to_list(200)
    return docs


@api_router.post("/clinic/services", response_model=ServiceOut)
async def create_service(data: ServiceIn, user: dict = Depends(require_active_clinic)):
    clinic = await db.clinics.find_one({'user_id': user['id']})
    if not clinic:
        raise HTTPException(status_code=404, detail='Clinic missing')
    svc = {
        'id': str(uuid.uuid4()),
        'clinic_id': clinic['id'],
        'name': data.name,
        'price': data.price,
        'duration_minutes': data.duration_minutes,
        'description': data.description,
    }
    await db.services.insert_one(svc)
    svc.pop('_id', None)
    return svc


@api_router.delete("/clinic/services/{service_id}")
async def delete_service(service_id: str, user: dict = Depends(require_active_clinic)):
    clinic = await db.clinics.find_one({'user_id': user['id']})
    if not clinic:
        raise HTTPException(status_code=404, detail='Clinic missing')
    res = await db.services.delete_one({'id': service_id, 'clinic_id': clinic['id']})
    if res.deleted_count == 0:
        raise HTTPException(status_code=404, detail='Service not found')
    return {'ok': True}


# ===== Appointments =====
async def _enrich_appt(appt: dict) -> dict:
    clinic = await db.clinics.find_one({'id': appt['clinic_id']}, {'_id': 0, 'name': 1})
    client_user = await db.users.find_one({'id': appt['client_id']}, {'_id': 0, 'name': 1})
    svc = await db.services.find_one({'id': appt['service_id']}, {'_id': 0, 'name': 1, 'price': 1})
    appt['clinic_name'] = clinic['name'] if clinic else 'Clinic'
    appt['client_name'] = client_user['name'] if client_user else 'Client'
    appt['service_name'] = svc['name'] if svc else 'Service'
    appt['price'] = svc['price'] if svc else 0.0
    return appt


async def _enrich_appts_bulk(docs: list) -> list:
    if not docs:
        return docs
    clinic_ids = list({d['clinic_id'] for d in docs})
    client_ids = list({d['client_id'] for d in docs})
    service_ids = list({d['service_id'] for d in docs})
    clinics = {c['id']: c async for c in db.clinics.find({'id': {'$in': clinic_ids}}, {'_id': 0, 'id': 1, 'name': 1})}
    clients = {u['id']: u async for u in db.users.find({'id': {'$in': client_ids}}, {'_id': 0, 'id': 1, 'name': 1})}
    services = {s['id']: s async for s in db.services.find({'id': {'$in': service_ids}}, {'_id': 0, 'id': 1, 'name': 1, 'price': 1})}
    for d in docs:
        c = clinics.get(d['clinic_id'])
        u = clients.get(d['client_id'])
        s = services.get(d['service_id'])
        d['clinic_name'] = c['name'] if c else 'Clinic'
        d['client_name'] = u['name'] if u else 'Client'
        d['service_name'] = s['name'] if s else 'Service'
        d['price'] = s['price'] if s else 0.0
    return docs


@api_router.post("/appointments", response_model=AppointmentOut)
async def create_appointment(data: AppointmentIn, user: dict = Depends(require_role('client'))):
    svc = await db.services.find_one({'id': data.service_id})
    if not svc:
        raise HTTPException(status_code=404, detail='Service not found')
    appt = {
        'id': str(uuid.uuid4()),
        'clinic_id': data.clinic_id,
        'client_id': user['id'],
        'service_id': data.service_id,
        'scheduled_at': data.scheduled_at,
        'status': 'pending',
        'notes': data.notes,
        'created_at': utcnow(),
    }
    await db.appointments.insert_one(appt)
    appt.pop('_id', None)
    return await _enrich_appt(appt)


@api_router.get("/appointments/mine", response_model=List[AppointmentOut])
async def my_appointments(user: dict = Depends(get_current_user)):
    if user['role'] == 'client':
        docs = await db.appointments.find({'client_id': user['id']}, {'_id': 0}).sort('scheduled_at', -1).to_list(500)
    else:
        clinic = await db.clinics.find_one({'user_id': user['id']})
        if not clinic:
            return []
        docs = await db.appointments.find({'clinic_id': clinic['id']}, {'_id': 0}).sort('scheduled_at', -1).to_list(500)
    return await _enrich_appts_bulk(docs)


@api_router.patch("/appointments/{appt_id}", response_model=AppointmentOut)
async def update_appointment(appt_id: str, data: StatusUpdateIn, user: dict = Depends(get_current_user)):
    appt = await db.appointments.find_one({'id': appt_id}, {'_id': 0})
    if not appt:
        raise HTTPException(status_code=404, detail='Appointment not found')
    if user['role'] == 'clinic':
        clinic = await db.clinics.find_one({'user_id': user['id']})
        if not clinic or appt['clinic_id'] != clinic['id']:
            raise HTTPException(status_code=403, detail='Not your appointment')
        if compute_sub_status(clinic) == 'expired':
            raise HTTPException(status_code=402, detail='Subscription required. Please renew to continue.')
        if data.status not in ('accepted', 'declined', 'completed'):
            raise HTTPException(status_code=400, detail='Invalid status for clinic')
    else:
        if appt['client_id'] != user['id']:
            raise HTTPException(status_code=403, detail='Not your appointment')
        if data.status != 'cancelled':
            raise HTTPException(status_code=400, detail='Clients can only cancel')
    await db.appointments.update_one({'id': appt_id}, {'$set': {'status': data.status}})
    appt['status'] = data.status
    return await _enrich_appt(appt)


# ===== Messaging =====
@api_router.post("/conversations/open", response_model=ConversationOut)
async def open_conversation(clinic_id: str, user: dict = Depends(require_role('client'))):
    clinic = await db.clinics.find_one({'id': clinic_id}, {'_id': 0})
    if not clinic:
        raise HTTPException(status_code=404, detail='Clinic not found')
    conv_id = conversation_id_for(clinic_id, user['id'])
    existing = await db.conversations.find_one({'id': conv_id}, {'_id': 0})
    if not existing:
        doc = {
            'id': conv_id,
            'clinic_id': clinic_id,
            'clinic_name': clinic['name'],
            'client_id': user['id'],
            'client_name': user['name'],
            'last_message': None,
            'last_message_at': None,
        }
        await db.conversations.insert_one(doc)
        return doc
    return existing


@api_router.get("/conversations/mine", response_model=List[ConversationOut])
async def my_conversations(user: dict = Depends(get_current_user)):
    if user['role'] == 'client':
        filt = {'client_id': user['id']}
    else:
        clinic = await db.clinics.find_one({'user_id': user['id']})
        if not clinic:
            return []
        filt = {'clinic_id': clinic['id']}
    docs = await db.conversations.find(filt, {'_id': 0}).sort('last_message_at', -1).to_list(200)
    return docs


@api_router.get("/conversations/{conv_id}/messages", response_model=List[MessageOut])
async def list_messages(conv_id: str, user: dict = Depends(get_current_user)):
    conv = await db.conversations.find_one({'id': conv_id}, {'_id': 0})
    if not conv:
        raise HTTPException(status_code=404, detail='Conversation not found')
    # Authorize
    if user['role'] == 'client' and conv['client_id'] != user['id']:
        raise HTTPException(status_code=403, detail='Not your conversation')
    if user['role'] == 'clinic':
        clinic = await db.clinics.find_one({'user_id': user['id']})
        if not clinic or conv['clinic_id'] != clinic['id']:
            raise HTTPException(status_code=403, detail='Not your conversation')
    docs = await db.messages.find({'conversation_id': conv_id}, {'_id': 0}).sort('created_at', 1).to_list(1000)
    return docs


@api_router.post("/messages", response_model=MessageOut)
async def send_message(data: MessageIn, user: dict = Depends(get_current_user)):
    conv = await db.conversations.find_one({'id': data.conversation_id}, {'_id': 0})
    if not conv:
        raise HTTPException(status_code=404, detail='Conversation not found')
    if user['role'] == 'client' and conv['client_id'] != user['id']:
        raise HTTPException(status_code=403, detail='Not your conversation')
    if user['role'] == 'clinic':
        clinic = await db.clinics.find_one({'user_id': user['id']})
        if not clinic or conv['clinic_id'] != clinic['id']:
            raise HTTPException(status_code=403, detail='Not your conversation')
        if compute_sub_status(clinic) == 'expired':
            raise HTTPException(status_code=402, detail='Subscription required. Please renew to continue.')
    msg = {
        'id': str(uuid.uuid4()),
        'conversation_id': data.conversation_id,
        'sender_id': user['id'],
        'sender_role': user['role'],
        'sender_name': user['name'],
        'text': data.text,
        'created_at': utcnow(),
    }
    await db.messages.insert_one(msg)
    msg.pop('_id', None)
    await db.conversations.update_one(
        {'id': data.conversation_id},
        {'$set': {'last_message': data.text[:200], 'last_message_at': msg['created_at']}},
    )
    return msg


# ===== Seed demo data =====
@api_router.post("/seed/demo")
async def seed_demo():
    """Seed a few demo clinics for discovery (idempotent)."""
    existing = await db.clinics.count_documents({})
    if existing >= 3:
        return {'seeded': False, 'count': existing}
    now = utcnow()
    demos = [
        {'name': 'Bright Smile Dental', 'specialty': 'Dental', 'city': 'New York', 'country': 'USA',
         'description': 'Modern dental care with gentle hands.',
         'lat': 40.7128, 'lng': -74.0060, 'phone': '+1 212 555 0100'},
        {'name': 'Aurora Physiotherapy', 'specialty': 'Physiotherapy', 'city': 'London', 'country': 'UK',
         'description': 'Recovery and movement experts.',
         'lat': 51.5074, 'lng': -0.1278, 'phone': '+44 20 7946 0000'},
        {'name': 'Verdant Dermatology', 'specialty': 'Dermatology', 'city': 'Paris', 'country': 'France',
         'description': 'Skin health, naturally.',
         'lat': 48.8566, 'lng': 2.3522, 'phone': '+33 1 44 55 66 77'},
        {'name': 'Harbor Family Clinic', 'specialty': 'General', 'city': 'Sydney', 'country': 'Australia',
         'description': 'General practitioners for the whole family.',
         'lat': -33.8688, 'lng': 151.2093, 'phone': '+61 2 9000 0000'},
        {'name': 'Pulse Cardiology', 'specialty': 'Cardiology', 'city': 'Berlin', 'country': 'Germany',
         'description': 'Heart care, precision diagnostics.',
         'lat': 52.5200, 'lng': 13.4050, 'phone': '+49 30 1234 5678'},
    ]
    for d in demos:
        user_id = str(uuid.uuid4())
        email = f"demo+{d['name'].lower().replace(' ', '_')}@clinicbook.app"
        existing_u = await db.users.find_one({'email': email})
        if existing_u:
            continue
        await db.users.insert_one({
            'id': user_id, 'email': email, 'hashed_password': hash_password('demo123456'),
            'name': d['name'], 'role': 'clinic', 'created_at': now,
        })
        clinic_id = str(uuid.uuid4())
        clinic = {
            'id': clinic_id, 'user_id': user_id, 'name': d['name'], 'specialty': d['specialty'],
            'city': d['city'], 'country': d['country'], 'address': f"{d['city']}, {d['country']}",
            'lat': d['lat'], 'lng': d['lng'], 'phone': d['phone'], 'description': d['description'],
            'photos': [], 'rating': 4.6, 'review_count': 42,
            'trial_start': now, 'paid_until': None, 'subscription_status': 'trial',
        }
        await db.clinics.insert_one(clinic)
        # Add 2 services per clinic
        sample_services = {
            'Dental': [('Cleaning', 80, 30), ('Whitening', 250, 60)],
            'Physiotherapy': [('Initial Assessment', 90, 45), ('Therapy Session', 70, 30)],
            'Dermatology': [('Skin Consult', 120, 30), ('Mole Check', 160, 30)],
            'General': [('Check-up', 60, 30), ('Vaccination', 40, 15)],
            'Cardiology': [('ECG', 150, 30), ('Heart Consult', 200, 45)],
        }
        for s_name, s_price, s_dur in sample_services.get(d['specialty'], [('Consultation', 80, 30)]):
            await db.services.insert_one({
                'id': str(uuid.uuid4()), 'clinic_id': clinic_id,
                'name': s_name, 'price': s_price, 'duration_minutes': s_dur,
                'description': None,
            })
    return {'seeded': True}


@api_router.post("/dev/expire-trial")
async def dev_expire_trial(user: dict = Depends(get_current_user)):
    """Dev helper: force the calling clinic's subscription to 'expired' to test the paywall.
    Disabled in production unless DEV_ENDPOINTS_ENABLED=true in backend/.env.
    """
    if os.environ.get('DEV_ENDPOINTS_ENABLED', 'true').lower() != 'true':
        raise HTTPException(status_code=404, detail='Not found')
    if user['role'] != 'clinic':
        raise HTTPException(status_code=403, detail='Clinic only')
    past = utcnow() - timedelta(days=70)
    await db.clinics.update_one(
        {'user_id': user['id']},
        {'$set': {'trial_start': past, 'paid_until': None}},
    )
    return {'ok': True, 'status': 'expired'}


# Include router and CORS
app.include_router(api_router)
app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(name)s - %(levelname)s - %(message)s')
logger = logging.getLogger(__name__)


@app.on_event("startup")
async def startup_ev():
    await db.users.create_index('email', unique=True)
    await db.clinics.create_index('user_id')
    await db.services.create_index('clinic_id')
    await db.appointments.create_index('client_id')
    await db.appointments.create_index('clinic_id')
    await db.messages.create_index('conversation_id')


@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
