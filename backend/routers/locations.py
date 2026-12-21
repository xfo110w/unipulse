from datetime import datetime
import re
from typing import List, Optional, Tuple
from urllib.parse import urljoin, urlparse, unquote
from fastapi import APIRouter, Depends, HTTPException, status
import httpx
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from backend.auth_utils import require_admin, require_viewer
from backend.database import get_db
from backend.models import Building, Room, BuildingPin, CustomPin
from backend.schemas import (
    BuildingCreate, BuildingRead, RoomCreate, RoomRead,
    BuildingPinCreate, BuildingPinRead,
    CustomPinCreate, CustomPinUpdate, CustomPinRead,
    MapLinkResolveRequest, MapLinkResolveResponse
)

router = APIRouter(prefix="/api/v1/locations", tags=["Locations"])

@router.get("/buildings", response_model=List[BuildingRead])
async def list_buildings(db: AsyncSession = Depends(get_db), _=Depends(require_viewer)):
    stmt = select(Building).options(selectinload(Building.rooms)).order_by(Building.id)
    result = await db.execute(stmt)
    return result.scalars().all()

@router.post("/buildings", response_model=BuildingRead, status_code=status.HTTP_201_CREATED)
async def create_building(payload: BuildingCreate, db: AsyncSession = Depends(get_db), _=Depends(require_admin)):
    # Check duplicate code
    stmt = select(Building).where(Building.code == payload.code)
    existing = (await db.execute(stmt)).scalar_one_or_none()
    if existing:
        raise HTTPException(status_code=400, detail="Building code already exists")
        
    building = Building(**payload.model_dump())
    db.add(building)
    await db.commit()
    
    stmt = select(Building).options(selectinload(Building.rooms)).where(Building.id == building.id)
    res = await db.execute(stmt)
    return res.scalar_one()

@router.delete("/buildings/{building_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_building(building_id: int, db: AsyncSession = Depends(get_db), _=Depends(require_admin)):
    stmt = select(Building).where(Building.id == building_id)
    building = (await db.execute(stmt)).scalar_one_or_none()
    if not building:
        raise HTTPException(status_code=404, detail="Building not found")
    await db.delete(building)
    await db.commit()
    return None

@router.get("/rooms", response_model=List[RoomRead])
async def list_rooms(building_id: Optional[int] = None, db: AsyncSession = Depends(get_db), _=Depends(require_viewer)):
    stmt = select(Room).order_by(Room.floor, Room.name)
    if building_id:
        stmt = stmt.where(Room.building_id == building_id)
    result = await db.execute(stmt)
    return result.scalars().all()

@router.post("/rooms", response_model=RoomRead, status_code=status.HTTP_201_CREATED)
async def create_room(payload: RoomCreate, db: AsyncSession = Depends(get_db), _=Depends(require_admin)):
    # Verify building exists
    b_stmt = select(Building).where(Building.id == payload.building_id)
    building = (await db.execute(b_stmt)).scalar_one_or_none()
    if not building:
        raise HTTPException(status_code=404, detail="Building not found")
        
    room = Room(**payload.model_dump())
    db.add(room)
    await db.commit()
    await db.refresh(room)
    return room

@router.delete("/rooms/{room_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_room(room_id: int, db: AsyncSession = Depends(get_db), _=Depends(require_admin)):
    stmt = select(Room).where(Room.id == room_id)
    room = (await db.execute(stmt)).scalar_one_or_none()
    if not room:
        raise HTTPException(status_code=404, detail="Room not found")
    await db.delete(room)
    await db.commit()
    return None

# ==========================================
# Building Pins API (Custom Pinning for Google Maps)
# ==========================================
@router.get("/building-pins", response_model=List[BuildingPinRead])
async def list_building_pins(db: AsyncSession = Depends(get_db), _=Depends(require_viewer)):
    """Returns all custom pinned building coordinates for Google Maps"""
    stmt = select(BuildingPin).order_by(BuildingPin.building_id)
    res = await db.execute(stmt)
    return res.scalars().all()

@router.post("/building-pins", response_model=BuildingPinRead)
async def set_building_pin(payload: BuildingPinCreate, db: AsyncSession = Depends(get_db), _=Depends(require_admin)):
    """Saves or updates custom pinned coordinate for a building"""
    stmt = select(BuildingPin).where(BuildingPin.building_id == payload.building_id)
    pin = (await db.execute(stmt)).scalar_one_or_none()
    now = datetime.utcnow()
    if pin:
        pin.lat = payload.lat
        pin.lng = payload.lng
        pin.updated_at = now
    else:
        pin = BuildingPin(
            building_id=payload.building_id,
            lat=payload.lat,
            lng=payload.lng,
            updated_at=now
        )
        db.add(pin)
    await db.commit()
    await db.refresh(pin)
    return pin

@router.delete("/building-pins/{building_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_building_pin(building_id: int, db: AsyncSession = Depends(get_db), _=Depends(require_admin)):
    """Deletes custom pinned coordinate for a building"""
    stmt = select(BuildingPin).where(BuildingPin.building_id == building_id)
    pin = (await db.execute(stmt)).scalar_one_or_none()
    if pin:
        await db.delete(pin)
        await db.commit()
    return None

# ==========================================
# Custom GPS / Map Link Pins & Resolver
# ==========================================
TRUSTED_MAP_HOSTS = {
    "maps.app.goo.gl",
    "goo.gl",
    "g.co",
    "google.com",
    "www.google.com",
    "maps.google.com",
    "google.co.th",
    "www.google.co.th",
    "maps.google.co.th",
}

def _valid_lat_lng(lat: float, lng: float) -> bool:
    return -90.0 <= lat <= 90.0 and -180.0 <= lng <= 180.0

def _extract_coords_from_text(text: str) -> Optional[Tuple[float, float, str]]:
    s = unquote((text or "").strip())

    # 1. Exact dropped-pin syntax in Google Maps URLs: !3dLAT!4dLNG
    m_3d4d = re.search(r"!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)", s)
    if m_3d4d:
        lat, lng = float(m_3d4d.group(1)), float(m_3d4d.group(2))
        if _valid_lat_lng(lat, lng):
            return lat, lng, "google_maps_place"

    # 2. Query parameters (?q=lat,lng, query=lat,lng, ll=lat,lng, center=lat,lng, destination=lat,lng)
    m_qp = re.search(r"[?&](?:q|query|ll|center|destination|sll)=(-?\d+(?:\.\d+)?)\s*[, ]\s*(-?\d+(?:\.\d+)?)", s)
    if m_qp:
        lat, lng = float(m_qp.group(1)), float(m_qp.group(2))
        if _valid_lat_lng(lat, lng):
            return lat, lng, "google_maps_query"

    # 3. @lat,lng in Google Maps URL
    m_at = re.search(r"@(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)", s)
    if m_at:
        lat, lng = float(m_at.group(1)), float(m_at.group(2))
        if _valid_lat_lng(lat, lng):
            return lat, lng, "google_maps_at"

    # 4. DMS format: 14°59'20.8"N 103°06'00.0"E
    m_dms = re.search(
        r"(\d{1,3})\s*[°º]\s*(\d{1,2})\s*['′]\s*(\d{1,2}(?:\.\d+)?)\s*(?:\"|″)?\s*([NSns])\s*[, ]*\s*"
        r"(\d{1,3})\s*[°º]\s*(\d{1,2})\s*['′]\s*(\d{1,2}(?:\.\d+)?)\s*(?:\"|″)?\s*([EWew])",
        s
    )
    if m_dms:
        lat = int(m_dms.group(1)) + int(m_dms.group(2)) / 60.0 + float(m_dms.group(3)) / 3600.0
        if m_dms.group(4).upper() == "S":
            lat = -lat
        lng = int(m_dms.group(5)) + int(m_dms.group(6)) / 60.0 + float(m_dms.group(7)) / 3600.0
        if m_dms.group(8).upper() == "W":
            lng = -lng
        if _valid_lat_lng(lat, lng):
            return round(lat, 6), round(lng, 6), "dms"

    # 5. Direct decimal pair (e.g. "14.98910, 103.10000" or "Lat: 14.98910 Lng: 103.10000")
    m_dec = re.search(r"(-?\d{1,2}\.\d{3,})\s*[,\s;/|]+\s*(-?\d{1,3}\.\d{3,})", s)
    if m_dec:
        lat, lng = float(m_dec.group(1)), float(m_dec.group(2))
        if _valid_lat_lng(lat, lng):
            return lat, lng, "decimal"

    return None

@router.post("/resolve-map-link", response_model=MapLinkResolveResponse)
async def resolve_map_link(payload: MapLinkResolveRequest, _=Depends(require_admin)):
    raw = (payload.input_text or "").strip()

    # Try direct extraction first
    direct = _extract_coords_from_text(raw)
    if direct:
        return MapLinkResolveResponse(lat=direct[0], lng=direct[1], source_type=direct[2])

    # Extract URL if embedded in shared text from mobile app (e.g. "Dropped pin https://maps.app.goo.gl/...")
    m_url = re.search(r"(https?://[^\s]+)", raw)
    if not m_url:
        raise HTTPException(
            status_code=400,
            detail="ไม่พบพิกัด Lat, Lng หรือลิงก์แผนที่ที่ถูกต้องในข้อความ"
        )

    target_url = m_url.group(1)

    def _validate_trusted_url(url_str: str) -> str:
        parsed_url = urlparse(url_str)
        if parsed_url.scheme not in ("http", "https"):
            raise HTTPException(
                status_code=400,
                detail="รองรับเฉพาะลิงก์ HTTP/HTTPS จาก Google Maps เท่านั้น"
            )
        host = (parsed_url.hostname or "").lower()
        if host not in TRUSTED_MAP_HOSTS:
            raise HTTPException(
                status_code=400,
                detail="รองรับเฉพาะลิงก์จาก Google Maps (maps.app.goo.gl, goo.gl, google.com/maps)"
            )
        return url_str

    current_url = _validate_trusted_url(target_url)

    try:
        async with httpx.AsyncClient(follow_redirects=False, timeout=8.0) as client:
            resp = None
            for _hop in range(6):
                resp = await client.get(
                    current_url,
                    headers={"User-Agent": "Mozilla/5.0 (compatible; UniPulse/1.0)"}
                )
                if resp.is_redirect and resp.headers.get("location"):
                    next_url = urljoin(current_url, resp.headers["location"])
                    extracted_redirect = _extract_coords_from_text(next_url)
                    if extracted_redirect:
                        return MapLinkResolveResponse(
                            lat=extracted_redirect[0],
                            lng=extracted_redirect[1],
                            resolved_url=next_url,
                            source_type="google_maps_short_link"
                        )
                    current_url = _validate_trusted_url(next_url)
                    continue
                break

            if resp is None:
                raise HTTPException(status_code=502, detail="ไม่สามารถเปิดลิงก์ Google Maps ได้")

            final_url = str(resp.url)
            extracted = _extract_coords_from_text(final_url)
            if extracted:
                return MapLinkResolveResponse(
                    lat=extracted[0],
                    lng=extracted[1],
                    resolved_url=final_url,
                    source_type="google_maps_short_link"
                )
            # Fallback: search response body for embedded Google Maps coordinates
            body_extracted = _extract_coords_from_text(resp.text[:50000])
            if body_extracted:
                return MapLinkResolveResponse(
                    lat=body_extracted[0],
                    lng=body_extracted[1],
                    resolved_url=final_url,
                    source_type="google_maps_short_link"
                )
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=502, detail=f"ไม่สามารถเปิดลิงก์ Google Maps ได้: {str(e)}")

    raise HTTPException(
        status_code=400,
        detail="ไม่สามารถแกะค่าพิกัด Lat, Lng จากลิงก์นี้ได้ กรุณาลองคัดลอกลิงก์เต็มหรือเลขพิกัดมาวาง"
    )

@router.get("/custom-pins", response_model=List[CustomPinRead])
async def list_custom_pins(db: AsyncSession = Depends(get_db), _=Depends(require_viewer)):
    stmt = select(CustomPin).order_by(CustomPin.id.desc())
    res = await db.execute(stmt)
    return res.scalars().all()

@router.post("/custom-pins", response_model=CustomPinRead, status_code=status.HTTP_201_CREATED)
async def create_custom_pin(payload: CustomPinCreate, db: AsyncSession = Depends(get_db), _=Depends(require_admin)):
    pin = CustomPin(**payload.model_dump())
    db.add(pin)
    await db.commit()
    await db.refresh(pin)
    return pin

@router.put("/custom-pins/{pin_id}", response_model=CustomPinRead)
async def update_custom_pin(pin_id: int, payload: CustomPinUpdate, db: AsyncSession = Depends(get_db), _=Depends(require_admin)):
    stmt = select(CustomPin).where(CustomPin.id == pin_id)
    pin = (await db.execute(stmt)).scalar_one_or_none()
    if not pin:
        raise HTTPException(status_code=404, detail="Custom pin not found")
    for k, v in payload.model_dump(exclude_unset=True).items():
        setattr(pin, k, v)
    pin.updated_at = datetime.utcnow()
    await db.commit()
    await db.refresh(pin)
    return pin

@router.delete("/custom-pins/{pin_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_custom_pin(pin_id: int, db: AsyncSession = Depends(get_db), _=Depends(require_admin)):
    stmt = select(CustomPin).where(CustomPin.id == pin_id)
    pin = (await db.execute(stmt)).scalar_one_or_none()
    if not pin:
        raise HTTPException(status_code=404, detail="Custom pin not found")
    await db.delete(pin)
    await db.commit()
    return None
