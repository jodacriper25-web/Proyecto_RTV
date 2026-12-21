# Modelo matemático – Centro de Revisión Técnica Vehicular (RTV)

> Base para la sección 7.2–7.3 del informe. Los parámetros numéricos son **supuestos iniciales**
> y deben calibrarse con datos de campo o fuentes citables antes de presentar conclusiones.

## 1. Sistema

Red de colas **en serie (tándem)** con 4 estaciones multiservidor:

```
llegadas ──► [Caja] ──► [Inspección visual] ──► [Frenos] ──► [Gases] ──► salida
   λ(t)        c=1            c=2                 c=1          c=1
              B=∞             B=2                 B=2          B=2
   │
   └─► abandono (reneging) / desistimiento (balking): solo en la cola de Caja
```

- **Simulación terminante**: se admiten vehículos en [0, T), con T = cierre − apertura = 540 min
  (08:00–17:00). Los vehículos que ya entraron terminan su recorrido. No hay período de calentamiento.
- **Tiempo total de simulación**: T_fin = max(T, instante de salida del último vehículo).

## 2. Llegadas – proceso de Poisson no homogéneo (NHPP)

λ(t) constante por tramos (veh/h):

| Tramo | 08–10 | 10–13 | 13–15 | 15–17 |
|---|---|---|---|---|
| λ | 14 | 10 | 8 | 10 |

E[N(T)] = ∫₀ᵀ λ(t) dt = 2·14 + 3·10 + 2·8 + 2·10 = **94 vehículos/día**.

Generación por *thinning* (Lewis–Shedler): λ* = max λ(t); candidato t ← t + Exp(λ*);
se acepta con probabilidad λ(t)/λ*.

Atributo del vehículo: combustible diésel con p = 0.30.

## 3. Tiempos de servicio (min)

| Estación | c | Distribución | E[S] | ρ = λ̄·E[S]/c |
|---|---|---|---|---|
| Caja | 1 | Triangular(1.5, 2.5, 5) | 3.00 | 0.52 |
| Inspección visual | 2 | Lognormal(media 6, desv 1.5) | 6.00 | 0.52 |
| Frenos | 1 | Triangular(3, 4, 7) | 4.67 | 0.81 |
| Gases | 1 | Gasolina Tri(3,4,6) / Diésel Tri(5,7,10) | 0.7·4.33 + 0.3·7.33 = 5.23 | 0.91 |

λ̄ = 94/540 veh/min. En la hora pico (λ = 14 veh/h) frenos y gases superan ρ = 1: la cola crece
y se descarga en las horas valle. **Cuello de botella esperado: Gases.**

Lognormal parametrizada por media m y desviación s de la variable:
σ² = ln(1 + s²/m²), μ = ln m − σ²/2.

## 4. Abandono

- **Reneging** (solo en la cola de Caja): el vehículo j trae una paciencia Pⱼ ~ Exp(media 30 min).
  Si el inicio de su servicio sⱼ > aⱼ + Pⱼ, abandona en aⱼ + Pⱼ. Tras pagar ya no abandona.
- **Balking** (opcional): si al llegar Lq_caja ≥ N_b (= 15), no entra.
- Se reportan por separado; tasa de abandono = (reneging + balking) / llegadas.

## 5. Bloqueo después del servicio (BAS)

La estación i admite como máximo cᵢ + Bᵢ vehículos (en cola + en servicio + bloqueados en su
servidor). Al terminar en i, el vehículo pasa a i+1 solo si Nᵢ₊₁ < cᵢ₊₁ + Bᵢ₊₁; si no, sigue
ocupando su servidor en i (**bloqueado**) hasta que se libere un lugar (orden FIFO).
En una línea en serie sin ciclos no puede haber interbloqueo.

## 6. Métricas (por réplica)

| Métrica | Definición |
|---|---|
| Atendidos | vehículos que completan las 4 estaciones |
| Abandonos | reneging + balking |
| Espera Wq,j | suma de los tiempos en cola del vehículo j (atendidos) |
| Espera máxima | maxⱼ Wq,j |
| Tiempo en el sistema Wⱼ | salida − llegada = espera + bloqueo + servicio |
| Longitud de cola L̄q | (1/T_fin) ∫₀^T_fin Lq(t) dt (todas las colas; también por estación) |
| Longitud máxima | max Lq(t) (solo cuentan los vehículos que realmente esperan) |
| Utilización del servidor k | tiempo atendiendo / T_fin (el tiempo bloqueado se reporta aparte) |
| Tiempo total | T_fin |

## 7. Análisis de salida

- **R réplicas** independientes; IC: x̄ ± t_{R−1, 1−α/2} · s/√R.
- **Número de réplicas**: con R₀ piloto y semiamplitud h₀, R* = ⌈R₀ (h₀ / (0.05·x̄))²⌉ para
  semiamplitud relativa ≤ 5 % en el tiempo en el sistema (la API devuelve R* por escenario).
- **Números aleatorios comunes (CRN)**: cada flujo (llegadas, combustible, paciencia, servicio de
  cada estación) tiene su propia semilla derivada de (semilla, réplica, nombre). Todos los
  escenarios ven los mismos vehículos ⇒ se comparan con **IC t pareado** de Dᵣ = Xᵣᴬ − Xᵣᴮ.

## 8. Comparación automática y "mejor desempeño"

1. Normalización min-max de cada métrica entre escenarios (menor = mejor):
   zₘ = (xₘ − min)/(max − min).
2. Puntaje S = Σ wₘ zₘ / Σ wₘ con pesos por defecto: tiempo en sistema 0.30, tasa de abandono
   0.30, espera promedio 0.20, espera máxima 0.10, cola promedio 0.10.
3. Gana el menor S. **Desempate por recursos**: si otro escenario no difiere significativamente
   del ganador en ninguna métrica ponderada y usa menos servidores, se prefiere ése.
4. Justificación automática: diferencias pareadas con IC frente al escenario base y
   cuello de botella (estación de mayor utilización) antes y después.

## 9. Verificación y validación

| Prueba | Resultado esperado |
|---|---|
| Conservación | llegadas = atendidos + reneging + balking |
| Descomposición | Σ W = Σ espera + Σ bloqueo + Σ servicio |
| Ley de Little | L̄q = λ_ef · W̄q exacta por estación y réplica |
| Red de Jackson (Poisson, exponencial, B = ∞, sin abandono) | utilización y Wq dentro del IC 99 % de los valores M/M/c (Erlang C), 100 réplicas de 24 h y 300 min de calentamiento |
| CRN | escenarios distintos reciben vehículos idénticos con la misma semilla |
| Generadores | medias muestrales de cada distribución; E[N(T)] y Var[N(T)] del NHPP |

Ver `backend/tests/`.
