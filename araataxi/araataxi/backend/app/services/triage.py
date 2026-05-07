"""Lightweight triage logic — maps caller responses to priority + ambulance level.

In production this should be backed by a clinical protocol (e.g. MPDS / EMD)
and ideally double-checked by a remote nurse hotline. This is a sensible
default for an MVP and explicitly errs on the side of caution.
"""
from app.models.emergency import EmergencyPriority, MedicalCondition
from app.models.driver import VehicleType


CRITICAL_CONDITIONS = {
    MedicalCondition.CARDIAC,
    MedicalCondition.STROKE,
    MedicalCondition.GUNSHOT,
    MedicalCondition.RESPIRATORY,
    MedicalCondition.POISONING,
}


def auto_triage(
    condition: MedicalCondition,
    consciousness: str | None,
    breathing: str | None,
    bleeding: bool,
    age: int | None = None,
) -> tuple[EmergencyPriority, VehicleType]:
    """Return (priority, recommended_ambulance_type)."""
    # Hard P1 indicators
    if (consciousness or "").lower() in {"unconscious", "unresponsive"}:
        return EmergencyPriority.P1_CRITICAL, VehicleType.AMBULANCE_ALS
    if (breathing or "").lower() in {"none", "absent", "labored"}:
        return EmergencyPriority.P1_CRITICAL, VehicleType.AMBULANCE_ALS
    if condition in CRITICAL_CONDITIONS:
        return EmergencyPriority.P1_CRITICAL, VehicleType.AMBULANCE_ALS

    # Pediatric obstetric trauma → P1
    if condition == MedicalCondition.OBSTETRIC and bleeding:
        return EmergencyPriority.P1_CRITICAL, VehicleType.AMBULANCE_ALS
    if condition == MedicalCondition.PEDIATRIC and (age is not None and age < 2):
        return EmergencyPriority.P1_CRITICAL, VehicleType.AMBULANCE_ALS

    # Bleeding without other critical signs → P2
    if bleeding or condition in {MedicalCondition.ACCIDENT_TRAUMA, MedicalCondition.BURN}:
        return EmergencyPriority.P2_URGENT, VehicleType.AMBULANCE_BLS

    return EmergencyPriority.P2_URGENT, VehicleType.AMBULANCE_BLS


def hospital_capability_for(condition: MedicalCondition) -> dict:
    """Map condition → hospital capability flags for nearest-hospital selection."""
    return {
        "needs_trauma": condition in {MedicalCondition.ACCIDENT_TRAUMA,
                                      MedicalCondition.GUNSHOT,
                                      MedicalCondition.BURN},
        "needs_maternity": condition == MedicalCondition.OBSTETRIC,
        "needs_pediatric": condition == MedicalCondition.PEDIATRIC,
        "needs_icu": condition in {MedicalCondition.CARDIAC,
                                   MedicalCondition.STROKE,
                                   MedicalCondition.RESPIRATORY},
    }
