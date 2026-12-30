# api-auth-regression

> **English summary.** An authentication and authorization regression suite for APIs, built with Playwright and TypeScript. It runs the same tests against two modes of [VAmPI](https://github.com/erev0s/VAmPI), an API that is vulnerable on purpose. Each regression test must fail against the vulnerable mode and pass against the fixed one, which shows that it detects a real flaw. `npm run verify` also checks that every failure comes from the security check of that case, not from a stopped container or a broken setup.

## Qué problema resuelve

Un test de seguridad en verde puede significar que la API está protegida o que el test no detecta nada. Desde fuera, los dos casos se ven igual.

Esta suite los distingue. Ejecuta **el mismo test** contra una versión vulnerable y otra corregida de la misma API. Si falla en la primera y pasa en la segunda, detecta un fallo real. Los tests no saben contra qué versión corren.

## Resultado

Ejecución de `npm run verify:fresh` del 2026-12-29: los 13 casos se comportaron como se esperaba en los dos modos.

| Clase | Casos | Modo seguro | Modo vulnerable | Qué demuestra |
|---|---|---|---|---|
| `regression` | 5 | pasan | **fallan** | El test detecta el fallo y confirma su corrección |
| `control` | 5 | pasan | pasan | La protección básica funciona y la suite no da falsas alarmas |
| `residual` | 3 | **fallan** | **fallan** | Riesgo conocido que VAmPI mantiene también en modo seguro |

Los 5 casos `regression` corresponden a 4 fallos: `AUTHZ-04` demuestra el impacto de `AUTHZ-03`. Todos están puestos a propósito en VAmPI; no son hallazgos míos.

Para ver un caso a fondo: [análisis de `AUTHZ-01`, leer el libro privado de otro usuario](docs/analysis-authz-01.md).

## Por qué hay rojos en modo seguro

Es lo esperado y la suite no está rota. El modo «seguro» de VAmPI corrige unos fallos y mantiene otros. Los 3 casos `residual` documentan los que mantiene:

- **`AUTHZ-09`:** un endpoint de depuración entrega las contraseñas a cualquiera.
- **`AUTHN-03`:** la clave que firma los tokens está publicada en el código, así que cualquiera puede fabricar uno. Es el más grave: permite actuar como administrador también en modo seguro.
- **`AUTHN-04`:** el registro revela si un usuario existe.

No cuentan como detecciones. El veredicto lo da `verify`, no el color de cada test.

## Cómo ejecutarlo

Necesitas Docker en marcha, con Compose, y Node 26. Desde la carpeta del repositorio, instala las dependencias una vez:

```bash
npm ci
```

Después, un solo comando crea el laboratorio desde cero y verifica los 13 casos:

```bash
npm run verify:fresh
```

Termina con `VERIFIED` y código 0. La primera vez descarga y construye VAmPI, así que necesita conexión. Para apagar el laboratorio:

```bash
npm run lab:down
```

| Comando | Para qué sirve |
|---|---|
| `npm run verify` | Verifica con el laboratorio que ya esté en marcha |
| `npm run test:secure` | Resultado sin interpretar del modo seguro. Termina en error por los 3 `residual` y al final los explica |
| `npm run test:vulnerable` | Lo mismo con el modo vulnerable y sus 8 rojos |
| `npm run typecheck`, `npm run lint`, `npm run test:unit` | Comprobaciones del código, sin laboratorio |
| `npm run lint:workflows`, `npm run scan:secrets` | Validan los workflows y buscan secretos en el historial |

El informe HTML de cada ejecución queda en `reports/`.

## Casos

La fuente de verdad es [`roles-matrix.yaml`](roles-matrix.yaml). `verify` falla si un caso no tiene test o si un test no está en la matriz.

| ID | Clase | Quién lo intenta | Qué comprueba | ASVS 5.0.0 | API 2023 |
|---|---|---|---|---|---|
| `AUTHZ-01` | regression | Usuario que no es el dueño | No lee el libro privado de otro | 8.2.2 | API1 |
| `AUTHZ-02` | regression | Usuario que no es el titular | No cambia la contraseña de otro | 8.2.2 | API1 |
| `AUTHZ-03` | regression | Anónimo | No se registra como administrador | 15.3.3 | API3 |
| `AUTHZ-04` | regression | Quien se registró como administrador | No borra a otro usuario | 15.3.3 | API3 |
| `AUTHN-01` | regression | Anónimo | El login fallido no revela si el usuario existe | 6.3.8 | sin mapear |
| `AUTHN-02` | control | Anónimo | Se rechazan los tokens ausentes o inválidos | 9.1.1, 9.1.2 | API2 |
| `AUTHZ-05` | control | Dueño del libro | Lee su propio libro | 8.2.2 | API1 |
| `AUTHZ-06` | control | Usuario normal | No borra a otro usuario | 8.2.1 | API5 |
| `AUTHZ-07` | control | Administrador legítimo | Sí puede borrar a un usuario | 8.2.1 | API5 |
| `AUTHZ-08` | control | Usuario que no es el titular | No cambia el email de otro | 8.2.2 | API1 |
| `AUTHZ-09` | residual | Anónimo | El endpoint de depuración no entrega contraseñas | 15.3.1 | API3 |
| `AUTHN-03` | residual | Anónimo que conoce la clave publicada | Se rechaza un token falsificado | 13.3.1 | API2 |
| `AUTHN-04` | residual | Anónimo | El registro no revela si el usuario existe | 6.3.8 | sin mapear |

Las peticiones y respuestas reales que confirmaron cada caso están en [docs/lab-verification.md](docs/lab-verification.md).

## Referencias OWASP

| Referencia | Tema | Casos |
|---|---|---|
| [ASVS 6.3.8](https://github.com/OWASP/ASVS/blob/v5.0.0_release/5.0/en/0x15-V6-Authentication.md) (nivel 3) | Enumeración de usuarios, también en el registro | `AUTHN-01`, `AUTHN-04` |
| [ASVS 8.2.1](https://github.com/OWASP/ASVS/blob/v5.0.0_release/5.0/en/0x17-V8-Authorization.md) (nivel 1) | Permisos por función | `AUTHZ-06`, `AUTHZ-07` |
| [ASVS 8.2.2](https://github.com/OWASP/ASVS/blob/v5.0.0_release/5.0/en/0x17-V8-Authorization.md) (nivel 1) | Permisos por objeto | `AUTHZ-01`, `AUTHZ-02`, `AUTHZ-05`, `AUTHZ-08` |
| [ASVS 9.1.1 y 9.1.2](https://github.com/OWASP/ASVS/blob/v5.0.0_release/5.0/en/0x18-V9-Self-contained-Tokens.md) (nivel 1) | Firma y algoritmo del token | `AUTHN-02` |
| [ASVS 13.3.1](https://github.com/OWASP/ASVS/blob/v5.0.0_release/5.0/en/0x22-V13-Configuration.md) (nivel 2) | Secretos en el código fuente | `AUTHN-03` |
| [ASVS 15.3.1](https://github.com/OWASP/ASVS/blob/v5.0.0_release/5.0/en/0x24-V15-Secure-Coding-and-Architecture.md) (nivel 1) | Campos devueltos de más | `AUTHZ-09` |
| [ASVS 15.3.3](https://github.com/OWASP/ASVS/blob/v5.0.0_release/5.0/en/0x24-V15-Secure-Coding-and-Architecture.md) (nivel 2) | Asignación masiva de campos | `AUTHZ-03`, `AUTHZ-04` |
| [API1:2023](https://github.com/OWASP/API-Security/blob/master/editions/2023/en/0xa1-broken-object-level-authorization.md) | Autorización a nivel de objeto | `AUTHZ-01`, `AUTHZ-02`, `AUTHZ-05`, `AUTHZ-08` |
| [API2:2023](https://github.com/OWASP/API-Security/blob/master/editions/2023/en/0xa2-broken-authentication.md) | Autenticación | `AUTHN-02`, `AUTHN-03` |
| [API3:2023](https://github.com/OWASP/API-Security/blob/master/editions/2023/en/0xa3-broken-object-property-level-authorization.md) | Autorización a nivel de propiedad | `AUTHZ-03`, `AUTHZ-04`, `AUTHZ-09` |
| [API5:2023](https://github.com/OWASP/API-Security/blob/master/editions/2023/en/0xa5-broken-function-level-authorization.md) | Autorización a nivel de función | `AUTHZ-06`, `AUTHZ-07` |

`AUTHN-01` y `AUTHN-04` no tienen categoría API 2023 porque ninguna trata con claridad la enumeración de usuarios.

## Cuándo vale un rojo

Un contenedor caído también da rojo. Por eso `verify` solo acepta un fallo como detección si su mensaje es la comprobación de seguridad de ese caso, identificada con su ID. Termina en error si:

- un destino no está en el modo que se pidió;
- un caso no se ejecuta, agota el tiempo o no tiene ninguna comprobación de seguridad;
- el rojo viene de la red, de la preparación o de un error interno del servidor, aunque VAmPI lo esconda en una respuesta 200;
- un caso pasa donde debía fallar, o al revés.

## Límites

- **«Modo seguro» no significa API segura.** Solo significa que los 4 fallos de los casos `regression` están corregidos.
- **`verify` no juzga si una comprobación está bien pensada.** Comprueba que el rojo viene de ella.
- **No se prueban la fuerza bruta ni el límite de peticiones.** VAmPI no tiene límite en ningún modo, así que no los distinguiría, y probarlo bien haría la suite lenta e inestable.
- **`AUTHN-01` compara respuestas, no tiempos.**
- **La lista de usuarios de VAmPI es pública** (`GET /users/v1`). Su documentación la presenta como función prevista, así que no es un caso, pero resta valor práctico a corregir `AUTHN-01`.
- **Fuera de alcance:** la inyección SQL y el ReDoS, que VAmPI también incluye, no son fallos de autenticación ni de autorización.
- **Probado en dos entornos:** macOS con Apple Silicon y el CI de GitHub, con Ubuntu en amd64. En otros sistemas no se ha comprobado.
- **Algunas dependencias de Python de VAmPI no tienen versión fija**, aunque el código y la imagen base sí lo están.

## Uso ético

La suite lanza ataques reales, pero solo contra el laboratorio que levanta este proyecto. Su cliente HTTP rechaza cualquier destino que no sea `127.0.0.1` en los puertos 5001 y 5002 y no sigue redirecciones. El lint impide que un caso use otro cliente. No quites ese límite para probar sistemas sin autorización escrita de su dueño.

VAmPI es vulnerable a propósito: no lo publiques fuera de tu máquina. Más en [SECURITY.md](SECURITY.md).

## Cómo se usó la IA

Este proyecto se hizo con Claude Code.

- **Decidí yo:** el objetivo y ampliar el alcance a autenticación y autorización. También aprobé la matriz final y di paso a cada fase.
- **Propuso la IA y acepté:**
  - Otra IA redactó las instrucciones iniciales (`PROMPT.md`, que no está en el repositorio). De ahí vienen las tres clases de caso, la lista inicial de casos, las herramientas y las reglas, como que ninguna prueba se debilita para que salga verde.
  - Claude Code propuso contar `AUTHZ-04` como impacto de `AUTHZ-03`, y añadir un caso `AUTHZ-10` que después recomendó retirar, porque la documentación de VAmPI lo contradecía.
- **Hizo Claude Code:** contrastar las hipótesis con el código y con peticiones reales, escribir el código, los tests, los workflows y esta documentación, y ejecutar las comprobaciones.
- **Revisó otro agente de IA, que no había visto el desarrollo:** encontró 8 problemas. El más grave hacía que `verify` aceptara como detección un error interno del servidor. Los 8 están resueltos; la lista está en [docs/decisions.md](docs/decisions.md#revisión-independiente).

Las decisiones, los riesgos y cómo se comprobó todo están en [docs/decisions.md](docs/decisions.md).

## Licencia

Código bajo [licencia MIT](LICENSE). [VAmPI](https://github.com/erev0s/VAmPI) es un proyecto de erev0s, también MIT. Este repositorio no incluye su código: lo construye desde el [commit `9d79f9d`](https://github.com/erev0s/VAmPI/tree/9d79f9dc3cdab2ed27028d52586bf2368cff3aa6).
