# Frontend – RTV-Sim (React Native + Expo SDK 58, TypeScript)

App móvil para configurar los escenarios A–D, ejecutar la comparación contra el backend y ver
las 9 métricas obligatorias, las gráficas y la recomendación automática.

## Ejecutar en el celular (Expo Go)

1. Inicia el backend en la PC, accesible desde la red local:
   ```powershell
   cd ..\backend
   .\.venv\Scripts\python.exe -m uvicorn app.main:app --host 0.0.0.0 --port 8000
   ```
2. Inicia la app:
   ```powershell
   cd frontend
   npm install        # solo la primera vez
   npx expo start
   ```
3. Instala **Expo Go** en el celular y escanea el QR. El celular y la PC deben estar en la misma Wi-Fi.
4. La URL del backend se propone sola (`http://<IP-de-la-PC>:8000`, tomada de Expo). Si no conecta,
   cámbiala en *Configurar → Backend* y usa **Probar conexión**. Revisa que el firewall de Windows
   permita Python en redes privadas.

Vista previa en el navegador: `npx expo start --web`.

## Scripts

| Comando | Uso |
|---|---|
| `npm run gen:api` | regenera `src/types/api.ts` desde `docs/api/openapi.json` (tras cambiar el contrato) |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run lint` | `expo lint` |

## Estructura

```
src/
├── app/                         rutas (Expo Router)
│   ├── _layout.tsx              proveedor de estado + Stack
│   └── (tabs)/
│       ├── _layout.tsx          pestañas Configurar / Resultados
│       ├── index.tsx            configuración: backend, parámetros, escenarios A–D, ejecutar
│       └── resultados.tsx       recomendación, 9 métricas, gráficas
├── api/client.ts                fetch con timeout, cancelación y errores legibles (red, 422, 5xx)
├── state/AppState.tsx           estado global persistido (AsyncStorage)
├── components/
│   ├── ui.tsx                   botones, campos numéricos validados, chips, avisos
│   ├── DistEditor.tsx           editor de distribuciones de probabilidad
│   ├── ScenarioEditor.tsx       servidores, espacios de espera y servicio por estación (con ρ)
│   ├── charts/                  gráficas en react-native-svg (barras con IC, utilización, línea, histograma)
│   └── resultados/              recomendación automática y tabla de métricas
├── types/                       api.ts (generado) + contract.ts (alias)
├── theme.ts                     colores (paleta de escenarios validada para daltonismo)
└── utils/                       formato es-EC, URL por defecto
```

Nada de la recomendación está escrito en la app: el ganador, el ranking y el "por qué" vienen de
`POST /api/v1/compare`.

## Pendiente para generar un APK

Expo Go permite HTTP en desarrollo. Para un APK independiente que hable con el backend por HTTP
(sin HTTPS) habrá que habilitar tráfico *cleartext* en Android mediante un config plugin, o publicar
el backend con HTTPS.
