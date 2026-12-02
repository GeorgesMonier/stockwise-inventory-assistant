# Stockwise · Asistente inteligente de gestión de inventario

Un chat conversacional (estilo WhatsApp / ChatGPT) con el que consultas y analizas todo el inventario.
Las respuestas llegan **dentro del chat** como texto, tablas, KPIs y gráficos interactivos. El panel de control,
el inventario, los productos y los movimientos están en el menú lateral (que se oculta para dejar todo el espacio al chat).

## Arranque

```bash
cp .env.example .env        # opcional
docker compose up --build
```

- Web: <http://localhost:4200>
- API: <http://localhost:5000/api/health>

La primera vez, `ollama-init` descarga **Qwen3 8B** (~5 GB) y el modelo de embeddings **bge-m3** (~1,2 GB).
Mientras tanto el chat ya responde (enrutado por palabras clave y textos resumidos); en cuanto el modelo esté listo,
*Configuración* mostrará los tres indicadores en verde. Qwen3 8B va mucho mejor con GPU NVIDIA:
descomenta el bloque `deploy` del servicio `ollama` en `docker-compose.yml`.

## Arquitectura

```
Angular (nginx) ──/api──▶ Flask ──▶ Spark SQL  (CSV → vistas temporales: products, movements)
                            ├────▶ ChromaDB    (ejemplos de intenciones, catálogo de productos, documentos adjuntos)
                            └────▶ Ollama      (Qwen3 8B: enrutado + redacción · bge-m3: embeddings)
```

Flujo de una pregunta (`backend/app/services/assistant.py`):

1. **Enrutado.** ChromaDB recupera los ejemplos más parecidos y Qwen3 elige una *intención* del catálogo
   (`backend/app/services/intents.py`) con sus parámetros (periodo, límite, meses…). El modelo **no escribe SQL**: solo elige entre
   consultas predefinidas, así las respuestas son predecibles y seguras.
2. **Datos.** Spark SQL ejecuta la consulta (`backend/app/services/analytics.py`) y devuelve bloques `text | table | chart | kpis`.
3. **Redacción.** Qwen3 resume el resultado en 2-3 frases usando solo cifras reales (`LLM_NARRATE=false` lo desactiva).

Si Ollama o ChromaDB no están disponibles, el asistente degrada con elegancia: ejemplo más parecido → palabras clave.

## Calidad y pruebas

El backend está organizado por responsabilidad en `api`, `services`, `repositories`, `infrastructure`, `core` y `data`.
El frontend agrupa las páginas y componentes propios por funcionalidad en `features`, los componentes reutilizables en
`shared/components`, y los servicios, modelos y estado compartido en `core`. El shell y la navegación están en `layout`.
Para ejecutar las pruebas localmente:

```powershell
Set-Location backend
python -m pip install -r requirements-dev.txt
python -m compileall -q app
python -m pytest

Set-Location ..\frontend
npm ci
npm test
npm run build
```

GitHub Actions ejecuta estas pruebas y la compilación de producción en cada push y pull request.

## API REST

| Método | Ruta | Descripción |
|---|---|---|
| POST | `/api/chat` | `{message, conversation_id?}` → `{conversation_id, blocks[]}` |
| POST | `/api/upload` | Adjunta `.txt/.md/.csv/.json` y lo indexa en ChromaDB |
| GET | `/api/dashboard`, `/api/analytics` | KPIs, gráficos y tablas |
| GET | `/api/inventory`, `/api/products`, `/api/movements` | Tablas de las secciones |
| GET/DELETE | `/api/conversations[/<id>]` | Historial (SQLite) |
| GET | `/api/health` | Estado de Spark, ChromaDB y el modelo |
| POST | `/api/admin/reseed` | Regenera los datos de ejemplo |

## Usar tus propios datos

Reemplaza `products.csv` y `movements.csv` en el volumen `backend_data` (`/data`) conservando las columnas
(ver cabecera de `backend/app/data/seed.py`) y pulsa *Regenerar*/reinicia el backend. Los datos de ejemplo se generan
con fecha relativa a hoy.

## Añadir una nueva consulta

1. Escribe `intent_<nombre>` en `backend/app/services/analytics.py` (Spark SQL + bloques).
2. Descríbelo en `INTENTS` y añade 2-3 ejemplos a `INTENT_EXAMPLES` (`backend/app/services/intents.py`).

## Desarrollo sin Docker

```bash
cd backend && pip install -r requirements.txt   # requiere Java 17
DATA_DIR=./data OLLAMA_URL=http://localhost:11434 CHROMA_HOST=localhost python run.py
cd frontend && npm ci && npm start               # http://localhost:4200 (proxy a :5000)
```
