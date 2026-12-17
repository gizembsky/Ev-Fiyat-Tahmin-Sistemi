from fastapi import APIRouter, HTTPException, Request

from app.schemas.house import CompareIn, HouseIn
from app.services.predictor import ModelLimitError, Predictor, ValidationError

router = APIRouter(prefix="/api")


def _p(request: Request) -> Predictor:
    p = getattr(request.app.state, "predictor", None)
    if p is None:
        raise HTTPException(503, "Model yüklenemedi.")
    return p


@router.get("/health")
def health(request: Request):
    return {"status": "ok", "model_loaded": getattr(request.app.state, "predictor", None) is not None}


@router.get("/meta")
def meta(request: Request):
    return _p(request).meta()


@router.post("/predict")
def predict(body: HouseIn, request: Request):
    try:
        return _p(request).predict(body.model_dump())
    except ValidationError as e:
        raise HTTPException(422, str(e))
    except ModelLimitError as e:
        raise HTTPException(409, str(e))


@router.post("/compare")
def compare(body: CompareIn, request: Request):
    try:
        return _p(request).compare(body.a.model_dump(), body.b.model_dump())
    except ValidationError as e:
        raise HTTPException(422, str(e))
    except ModelLimitError as e:
        raise HTTPException(409, str(e))


@router.get("/performance")
def performance(request: Request):
    return _p(request).performance()


@router.get("/regression")
def regression(request: Request):
    return _p(request).regression()


@router.get("/analysis")
def analysis(request: Request):
    try:
        return _p(request).analysis()
    except FileNotFoundError as e:
        raise HTTPException(503, str(e))
