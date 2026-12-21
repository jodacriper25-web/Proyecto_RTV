# RTV-Sim – Simulación y optimización de un centro de revisión técnica vehicular

Proyecto de investigación formativa – Técnicas de Simulación.

Aplicación móvil que simula (eventos discretos) un centro RTV con cuatro estaciones en serie
(caja, inspección visual, frenos, gases), con abandono de clientes y bloqueo entre estaciones,
calcula las métricas exigidas, genera gráficas y compara escenarios automáticamente para responder
**¿qué escenario tiene el mejor desempeño y por qué?**

| Carpeta | Contenido | Estado |
|---|---|---|
| `backend/` | Python + FastAPI + SimPy (motor DES y API) | ✅ fase 1 |
| `frontend/` | App móvil React Native + Expo SDK 58 (TypeScript) | ✅ fase 2 (configuración, ejecución, resultados) |
| `docs/` | modelo matemático, contrato de la API, informe y anexos | en curso |

- Modelo: [docs/modelo/modelo_matematico.md](docs/modelo/modelo_matematico.md)
- Backend: [backend/README.md](backend/README.md)
- Frontend: [frontend/README.md](frontend/README.md)
