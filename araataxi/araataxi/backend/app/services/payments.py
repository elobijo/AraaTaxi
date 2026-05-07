"""Payment provider abstractions — MTN MoMo, Zain Cash, Stripe, Cash, NGO subsidy.

Each provider implements `initiate(amount, phone_or_token, ref)` and returns a
provider reference + status. Webhooks update the Payment row to CAPTURED/FAILED.
"""
from __future__ import annotations
import uuid
import httpx
from app.core.config import settings
from app.models.ride import PaymentMethod, PaymentStatus


class PaymentResult:
    def __init__(self, status: PaymentStatus, reference: str, message: str = ""):
        self.status = status
        self.reference = reference
        self.message = message


# ── MTN Mobile Money (MoMo Collections API) ──────────────────────────────────
async def momo_request_to_pay(amount: float, phone: str, external_id: str) -> PaymentResult:
    """Initiate a MoMo Collection — pushes a USSD prompt to the rider's phone."""
    if not settings.MTN_MOMO_SUBSCRIPTION_KEY:
        # Sandbox fallback for dev
        return PaymentResult(PaymentStatus.PENDING, f"momo-sandbox-{uuid.uuid4().hex[:10]}",
                             "Sandbox mode — no real charge")

    ref = str(uuid.uuid4())
    url = f"{settings.MTN_MOMO_BASE_URL}/collection/v1_0/requesttopay"
    headers = {
        "X-Reference-Id": ref,
        "X-Target-Environment": settings.MTN_MOMO_TARGET_ENVIRONMENT,
        "Ocp-Apim-Subscription-Key": settings.MTN_MOMO_SUBSCRIPTION_KEY,
        "Authorization": f"Bearer {settings.MTN_MOMO_API_KEY}",
        "Content-Type": "application/json",
    }
    body = {
        "amount": str(int(amount)),
        "currency": "SSP",
        "externalId": external_id,
        "payer": {"partyIdType": "MSISDN", "partyId": phone.lstrip("+")},
        "payerMessage": "AraaTaxi ride payment",
        "payeeNote": f"Ride {external_id}",
    }
    async with httpx.AsyncClient(timeout=20.0) as client:
        r = await client.post(url, headers=headers, json=body)
    if r.status_code in (200, 202):
        return PaymentResult(PaymentStatus.AUTHORIZED, ref, "MoMo prompt sent")
    return PaymentResult(PaymentStatus.FAILED, ref, f"MoMo error {r.status_code}: {r.text}")


# ── Zain Cash ─────────────────────────────────────────────────────────────────
async def zain_initiate(amount: float, phone: str, external_id: str) -> PaymentResult:
    if not settings.ZAIN_CASH_MERCHANT_ID:
        return PaymentResult(PaymentStatus.PENDING, f"zain-sandbox-{uuid.uuid4().hex[:10]}",
                             "Sandbox mode — no real charge")
    url = f"{settings.ZAIN_CASH_BASE_URL}/transaction/init"
    body = {
        "amount": amount,
        "serviceType": "AraaTaxi",
        "msisdn": phone,
        "orderId": external_id,
        "redirectUrl": "https://araataxi.ss/payment/callback",
    }
    headers = {"Authorization": f"Bearer {settings.ZAIN_CASH_SECRET}"}
    async with httpx.AsyncClient(timeout=20.0) as client:
        r = await client.post(url, headers=headers, json=body)
    if r.status_code == 200:
        return PaymentResult(PaymentStatus.AUTHORIZED, r.json().get("transactionId", ""), "Zain Cash initiated")
    return PaymentResult(PaymentStatus.FAILED, "", f"Zain error {r.status_code}")


# ── Stripe (cards / international) ────────────────────────────────────────────
async def stripe_intent(amount_cents: int, currency: str = "usd") -> PaymentResult:
    if not settings.STRIPE_API_KEY:
        return PaymentResult(PaymentStatus.PENDING, f"stripe-sandbox-{uuid.uuid4().hex[:10]}", "Sandbox")
    import stripe
    stripe.api_key = settings.STRIPE_API_KEY
    intent = stripe.PaymentIntent.create(amount=amount_cents, currency=currency,
                                         description="AraaTaxi ride")
    return PaymentResult(PaymentStatus.AUTHORIZED, intent["id"], "Stripe intent created")


# ── Dispatcher ────────────────────────────────────────────────────────────────
async def initiate_payment(method: PaymentMethod, amount: float, phone: str,
                           external_id: str) -> PaymentResult:
    if method == PaymentMethod.CASH:
        return PaymentResult(PaymentStatus.PENDING, f"cash-{external_id}",
                             "Driver collects cash on completion")
    if method == PaymentMethod.NGO_SUBSIDY:
        return PaymentResult(PaymentStatus.AUTHORIZED, f"ngo-{external_id}", "Subsidy approved")
    if method == PaymentMethod.MTN_MOMO:
        return await momo_request_to_pay(amount, phone, external_id)
    if method == PaymentMethod.ZAIN_CASH:
        return await zain_initiate(amount, phone, external_id)
    if method == PaymentMethod.STRIPE:
        return await stripe_intent(int(amount * 100))
    return PaymentResult(PaymentStatus.FAILED, "", "Unknown method")
