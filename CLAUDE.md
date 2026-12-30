# api-auth-regression

Decisiones, riesgos y límites: `docs/decisions.md`. Los casos se deciden en `roles-matrix.yaml`; no añadas, cambies ni quites ninguno sin aprobación.

## Comandos

- `npm run verify:fresh`: recrea el laboratorio y verifica. `npm run verify` usa el que esté en marcha.
- `npm run test:secure` y `npm run test:vulnerable`: resultado sin interpretar. Los rojos pueden ser lo esperado; el veredicto lo da `verify`.
- `npm run typecheck`, `npm run lint` y `npm run test:unit`: no necesitan el laboratorio.
- `npm run lint:workflows` y `npm run scan:secrets`: necesitan Docker, no el laboratorio. `scan:secrets` solo mira lo que está en commits.
- `npm run lab:down`: para el laboratorio.

## Trampas

- El modo «seguro» de VAmPI no es seguro: la clave de los tokens (`random`) es pública también ahí.
- El código HTTP no basta. El login responde 200 si falla la contraseña y también si VAmPI falla por dentro (usa `logIn` o `canLogIn`, que lo distinguen), un usuario sin permiso recibe 401 y el cambio de contraseña responde 204 en los dos modos. Comprueba el efecto.
- `vampi.send()` corta el test ante un 5xx. `sendRaw()` es solo para el setup.
- Un caso nuevo debe demostrarse en los dos colores. Si es `control`, sabotéalo para verlo en rojo; si es `residual`, corrige el fallo en un contenedor desechable para verlo en verde.
- Usa `security()` solo para la afirmación de seguridad del caso y `expect()` para las precondiciones. `verify` rechaza un rojo cuyo mensaje no empiece por el ID.
- Un contenedor nuevo responde, pero no tiene tablas hasta llamar a `/createdb`. Solo lo llama `tests/lab.setup.ts`.
- No borres usuarios que tengan libros: `GET /books/v1` pasa a dar 500 para todos.
- El modo seguro rechaza emails con guiones, mayúsculas o dominios de más de tres letras.
- `gitleaks` termina en 0 aunque no haya podido leer el historial. Usa siempre `npm run scan:secrets`, que lo detecta. Tras clonar en local, Docker Desktop puede provocar ese error unos segundos; repite el comando.
- TypeScript se queda en la 6.0 hasta que `typescript-eslint` admita la 7.
