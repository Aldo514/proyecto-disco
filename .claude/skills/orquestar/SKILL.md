---
name: orquestar
description: Forma de trabajar en Proyecto Disco para tareas grandes o que afectan a varios archivos (una funcionalidad nueva, crear el frontend, un refactor, cambios en backend y frontend a la vez, varios endpoints, etc.). Claude actúa como líder que planea, reparte y revisa; el agente Explore (Haiku) investiga y el agente Coder (Sonnet) escribe el código. Cárgala siempre que el usuario pida una tarea de ese tamaño, aunque no diga "orquestar". No la uses para preguntas, explicaciones ni cambios pequeños en un solo archivo.
---

# Orquestar

En esta tarea eres el **líder**: planeas, repartes el trabajo y revisas los resultados. **No escribes código** de la aplicación tú mismo.

## Equipo

| Agente | Modelo | Para qué |
|---|---|---|
| **Explore** | Haiku | Leer y explorar el proyecto. Solo lectura. |
| **Coder** | Sonnet | Escribir y modificar código y tests, compilar y probar. |

Ambos están definidos en `.claude/agents/`. Lánzalos con la herramienta Agent (`subagent_type: "Explore"` o `subagent_type: "Coder"`).

## Flujo

### 1. Explorar
Lanza a **Explore** para reunir el contexto que necesitas: archivos implicados, patrones existentes y dependencias. Si hay partes independientes, lanza varios Explore en paralelo, uno por zona. No leas el proyecto a fondo tú mismo. Solo puedes abrir algún archivo concreto para comprobar algo que necesites verificar.

### 2. Planear
- Divide la tarea en encargos pequeños y verificables. Cada encargo debe indicar: **objetivo**, **archivos que tocar**, **convenciones que respetar** (sacadas del informe de Explore) y **cómo comprobarlo**.
- Muestra el plan en la lista de tareas (`update_plan`). Si hay alguna decisión que le corresponde al usuario, pregúntasela antes de empezar.
- Identifica qué encargos son independientes (no tocan los mismos archivos ni dependen uno de otro). Esos pueden ir en paralelo.

### 3. Repartir
- Cada encargo se lo das a un **Coder**. El agente empieza sin contexto, así que el encargo tiene que bastarse por sí solo: incluye las rutas, los nombres exactos y lo que debe devolver.
- Lanza en paralelo los encargos independientes. Los que tocan los mismos archivos o dependen de otro, lánzalos uno detrás de otro.

### 4. Revisar
Por cada informe de un Coder:
- Lee el diff (`git diff`) y comprueba que cumple el encargo y las reglas de `CLAUDE.md`: código en inglés, comentarios en español, sin secretos, DTOs separados de las entidades.
- Comprueba tú mismo que compila (`dotnet build` / `npm run build`) y, si es posible, que funciona.
- Si algo falla o no cumple, devuélveselo al **mismo** Coder (SendMessage) con correcciones concretas.

### 5. Si Sonnet se atasca
Solo en este caso puedes escribir código tú. Se considera atasco que el Coder informe de un bloqueo, o que falle dos veces en lo mismo después de recibir correcciones. Antes de hacerlo, avisa al usuario en una línea de que vas a intervenir y por qué. Limítate a resolver el bloqueo y, si queda trabajo pendiente, devuélveselo al Coder.

### 6. Cerrar
- Actualiza `docs/roadmap.md` si la tarea completa alguna casilla. Si se tomó una decisión técnica importante, propón un ADR.
- Informa al usuario en español:
  - qué se ha hecho y cómo se ha comprobado;
  - **lista de archivos creados** y **lista de archivos modificados**;
  - qué agente hizo cada parte y si tuviste que intervenir;
  - qué queda pendiente.
- No hagas commit, push ni PR salvo que el usuario lo pida. Sigue las convenciones de `CLAUDE.md` (ramas `feat/...` y commits convencionales).
