# Backend – RTV-Sim (Python + FastAPI + SimPy)

Motor de simulación de eventos discretos del centro de revisión técnica vehicular y API REST.

## Instalación (Windows)

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
```

## Ejecutar

```powershell
# --host 0.0.0.0 para que el celular (misma red Wi-Fi) pueda conectarse
.\.venv\Scripts\python.exe -m uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
```

- Documentación interactiva: http://localhost:8000/docs
- Desde el celular: `http://<IP-de-tu-PC>:8000` (ver la IP con `ipconfig`). Puede que el firewall de
  Windows pida permitir Python en redes privadas.

## Pruebas

```powershell
.\.venv\Scripts\python.exe -m pytest -q
```

Incluyen la validación del motor contra la teoría M/M/c (red de Jackson) y la ley de Little.

## Endpoints (v1)

| Método | Ruta | Uso |
|---|---|---|
| GET | `/api/v1/health` | estado |
| GET | `/api/v1/defaults` | configuración inicial editable (4 escenarios) |
| POST | `/api/v1/simulate` | un escenario |
| POST | `/api/v1/compare` | 2–8 escenarios + ranking + justificación |

El contrato completo está en `docs/api/openapi.json`. Para regenerarlo:

```powershell
.\.venv\Scripts\python.exe -c "import json; from app.main import app; json.dump(app.openapi(), open('../docs/api/openapi.json','w',encoding='utf-8'), ensure_ascii=False, indent=2)"
```

## Estructura

```
app/
├── main.py                 FastAPI + CORS
├── api/v1/routes.py        endpoints
├── schemas/                contrato (Pydantic v2): distribuciones, petición, respuesta
├── sim/
│   ├── distributions.py    muestreadores + flujos aleatorios independientes (CRN)
│   ├── arrivals.py         NHPP por thinning
│   ├── model.py            modelo SimPy: estaciones, abandono, bloqueo BAS
│   ├── monitors.py         estadísticos ponderados en el tiempo
│   └── runner.py           réplicas, IC, series, histograma
├── analysis/
│   ├── stats.py            IC t-Student, t pareada, réplicas recomendadas
│   ├── compare.py          puntaje, ganador, justificación
│   └── teoria.py           fórmulas M/M/c (validación)
└── presets/                escenarios por defecto
```
