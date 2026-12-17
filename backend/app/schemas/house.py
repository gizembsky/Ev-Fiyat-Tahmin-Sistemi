from pydantic import BaseModel, Field


class HouseIn(BaseModel):
    """Modelin kullandığı üç girdi: konum (il), net alan ve oda sayısı (salon dahil)."""
    city: str = Field(..., examples=["izmir"], description="İl adı (veri setindeki desteklenen iller)")
    net_m2: float = Field(..., examples=[120], description="Net alan (m²)")
    rooms: int = Field(..., examples=[4], description="Oda sayısı, salon dahil (4 = 3+1)")


class CompareIn(BaseModel):
    a: HouseIn
    b: HouseIn
