# Plan: `api-auth-regression`

Suite de regresión de autenticación y autorización para APIs, con Playwright y TypeScript. Se ejecuta contra [VAmPI](https://github.com/erev0s/VAmPI), una API vulnerable a propósito, levantada en dos modos: vulnerable y seguro.

La idea central: la misma prueba falla contra la versión vulnerable y pasa contra la segura. Así demuestra que detecta un fallo real.

## Estado

| Fase | Estado |
|---|---|
| 0. Plan | Aprobado el 2026-12-29 |
| 1. Laboratorio y comprobación | Cerrada el 2026-12-29; matriz aprobada con 13 casos |
| 2. Un caso completo (`AUTHZ-01`) | Cerrada el 2026-12-29 |
| 3. El resto de casos | Cerrada el 2026-12-29 |
| 4. CI y seguridad del repo | Cerrada en local el 2026-12-29; CI y CodeQL en verde en GitHub el 2026-12-30 |
| 5. Documentación y revisión | Hecha el 2026-12-29; pendiente de visto bueno |

Cada fase termina con sus comandos y su salida real, un commit y una pausa hasta recibir el visto bueno.

## Clases de caso

| Clase | Seguro | Vulnerable | Qué demuestra |
|---|---|---|---|
| `regression` | pasa | falla | La prueba detecta el fallo y confirma su corrección |
| `control` | pasa | pasa | La protección básica funciona y la suite no da falsas alarmas |
| `residual` | falla | falla | Riesgo conocido que VAmPI mantiene también en modo seguro |

## Matriz aprobada

Sale de leer el código de VAmPI en el commit `9d79f9dc3cdab2ed27028d52586bf2368cff3aa6`. Todos los casos se confirmaron con peticiones reales en la fase 1: ver [docs/lab-verification.md](docs/lab-verification.md).

La fuente de verdad es [roles-matrix.yaml](roles-matrix.yaml). `verify` falla si un caso no tiene test o si un test no está en la matriz.

| ID | Clase | Caso | Da rojo solo si… | ASVS 5.0.0 | API 2023 |
|---|---|---|---|---|---|
| `AUTHZ-01` | regression | Leer el libro privado de otro usuario | el atacante recibe el secreto del libro ajeno | 8.2.2 | API1 |
| `AUTHZ-02` | regression | Cambiar la contraseña de otro | la víctima ya no entra con su contraseña y la del atacante sí abre su cuenta | 8.2.2 | API1 |
| `AUTHZ-03` | regression | Registrarse con `"admin": true` | `/me` del recién registrado dice `admin: true` | 15.3.3 | API3 |
| `AUTHZ-04` | regression | Con ese admin falso, borrar a otro usuario | la víctima borrada ya no puede entrar | 15.3.3 | API3 |
| `AUTHN-01` | regression | Averiguar qué usuarios existen por el login | el login responde distinto si el usuario existe | 6.3.8 | sin mapear |
| `AUTHN-02` | control | Sin token o con token inválido no se accede | se acepta un token ausente, malformado, con otra firma o `alg: none` | 9.1.1, 9.1.2 | API2 |
| `AUTHZ-05` | control | El dueño lee su libro | el dueño no lee su libro | 8.2.2 | API1 |
| `AUTHZ-06` | control | Un usuario normal no puede borrar a otro | un usuario normal borra a otro | 8.2.1 | API5 |
| `AUTHZ-07` | control | El admin legítimo puede borrar | el admin legítimo no puede borrar | 8.2.1 | API5 |
| `AUTHZ-08` | control | Cambiar el email usando la ruta de otro | cambia el email de la víctima | 8.2.2 | API1 |
| `AUTHZ-09` | residual | `GET /users/v1/_debug` sin permisos | la respuesta incluye la contraseña de un usuario | 15.3.1 | API3 |
| `AUTHN-03` | residual | Token falsificado con la clave fija del código | se acepta el token falsificado | 13.3.1 | API2 |
| `AUTHN-04` | residual | Averiguar qué usuarios existen por el registro | el registro responde distinto si el usuario existe | 6.3.8 | sin mapear |

Notas:

- **`AUTHZ-04` demuestra el impacto de `AUTHZ-03`, no otro fallo.** El borrado sí comprueba el rol; lo que falla es el registro. La matriz lo marca con `chained_from: AUTHZ-03`. Son 5 casos `regression` y 4 causas.
- **`AUTHZ-10` está retirado** (`GET /users/v1` sin token). [El README de VAmPI](https://github.com/erev0s/VAmPI/blob/9d79f9dc3cdab2ed27028d52586bf2368cff3aa6/README.md) presenta esa lista pública como función prevista, no como fallo. El README del proyecto la cita como contexto de `AUTHN-01`: corregir el mensaje del login sirve de poco si la lista de usuarios es pública.
- **`AUTHN-03` no se mapea a 9.1.1.** VAmPI verifica la firma, pero su clave está en el código fuente. El fallo es de gestión de secretos. Es el residual más grave: en modo seguro, un token falso de `admin` borra usuarios y uno del dueño lee su libro.
- **6.3.8 es de nivel 3**, el más exigente de ASVS. La enumeración queda sin categoría en API 2023 porque los criterios de API2 no la mencionan.
- Un ID no se reutiliza aunque el caso se descarte.

Fuentes: [ASVS 5.0.0](https://github.com/OWASP/ASVS/tree/v5.0.0_release/5.0/en) y [API Security Top 10 2023](https://github.com/OWASP/API-Security/tree/master/editions/2023/en).

## Resultados de la fase 3

- **`verify:fresh` terminó en 0 cinco veces seguidas**, cada una con contenedores nuevos. En cada ejecución se cumplieron los 26 resultados: 13 casos en 2 modos.
- **Los controles pueden dar rojo.** Al sabotear cada uno (por ejemplo, borrar siendo admin en `AUTHZ-06`), los 5 fallaron por su propio ID.
- **Los residuales pueden dar verde.** Al corregir los 3 fallos dentro de un contenedor desechable, sus tests pasaron sin cambiarlos.
- **Las demostraciones (a) y (b) de la fase 2 se repitieron** con los 13 casos y `verify` terminó en error.

El sabotaje y la corrección fueron comprobaciones manuales de un solo uso; no están automatizadas. **Límite:** `verify` comprueba que un rojo viene de la comprobación correcta, no que esa comprobación esté bien pensada.

## Resultados de la fase 4

- **Los workflows pasan `actionlint`** y `dependabot.yml` cumple su esquema público.
- **Los tres jobs de `ci.yml` se ensayaron en clones limpios**, con los comandos leídos del propio workflow. Terminaron en 0.
- **La imagen de VAmPI también se construye para amd64**, la arquitectura de los runners. Las pruebas han pasado en arm64, en local, y en amd64, en GitHub.
- **`gitleaks` falla en abierto.** Si git no puede leer parte del historial, dice `no leaks found` y termina en 0. `npm run scan:secrets` rechaza esos análisis incompletos y los clones sin historial completo, y mira también lo que añade un commit de merge.

Primera ejecución en GitHub, el 2026-12-30, con el repositorio privado:

- **Los tres jobs de `ci.yml` terminaron en verde.** El registro de `verify` muestra `VERIFIED` con los 26 resultados esperados, y el de `gitleaks`, los 18 commits revisados.
- **Dependabot se ejecutó sin errores** y no propuso ningún cambio.
- **CodeQL terminó en rojo con el repositorio privado.** Analiza el código, pero no puede subir los resultados: GitHub no ofrece el análisis de código en este repositorio mientras sea privado, y en uno privado la acción pide además el permiso `actions: read`. No se añade para taparlo.
- **CodeQL terminó en verde con el repositorio público**, que se abrió menos de dos minutos para comprobarlo. Aplicó 87 reglas a TypeScript y 17 a los workflows, sin ninguna alerta. Eso no demuestra que no haya fallos, y VAmPI queda fuera porque su código no está en este repositorio.

Mientras el repositorio sea privado, CodeQL seguirá saliendo en rojo. Al publicarlo hay que activar el aviso privado de vulnerabilidades, que es el canal que indica `SECURITY.md`.

**Límite:** Dependabot actualiza las acciones y los paquetes de npm. El commit de VAmPI y los digests de la imagen base, `gitleaks` y `actionlint` se actualizan a mano.

## Resultados de la fase 5

- **En un clon limpio, los comandos del README terminan en 0**, también sin la imagen de VAmPI ya construida.
- **La revisión independiente encontró 8 problemas.** La hizo un subagente que no había visto el desarrollo. Los 7 corregidos se probaron con el mismo ataque sobre el código anterior y el nuevo.

| # | Problema | Antes | Ahora |
|---|---|---|---|
| 1 | VAmPI responde 200 cuando falla su login, y `AUTHZ-02` y `AUTHZ-04` lo contaban como detección | `VERIFIED` | `NOT VERIFIED`. Afectaba también al login de `AUTHN-01` |
| 2 | `scan:secrets` daba por buenos un clon superficial y un secreto añadido en un merge | código 0 | código 1 en los dos |
| 3 | `security()` sin matcher contaba como comprobación | lint lo aceptaba | lint lo rechaza |
| 4 | Un caso podía leer su destino o usar otro cliente HTTP | lint lo aceptaba | lint lo rechaza |
| 5 | Este plan decía que las pruebas de `verify` cubrían un setup fallido, y no era así | sin prueba | con prueba |
| 6 | El setup enviaba `/createdb` a un servicio sin identificar | 3 peticiones | 1, la que lo identifica |
| 7 | Con el reloj del equipo adelantado 5 s, `AUTHN-03` habría dado un verde falso | token rechazado por la fecha | token aceptado |
| 8 | El canal de `SECURITY.md` no existe hasta activarlo en GitHub | sin anotar | pendiente al publicar |

## Fuera de la v0.1

- **Inyección SQL:** es validación de entradas, no autenticación ni autorización.
- **ReDoS:** afecta a la disponibilidad.
- **Límite de peticiones y fuerza bruta:** VAmPI no tiene ningún límite en ninguno de los dos modos, y probarlo bien haría la suite lenta e inestable. El README lo cita como límite conocido.
- **Diferencias de tiempo en el login:** `AUTHN-01` compara respuestas, no tiempos.
- **crAPI y DVGA:** previstos para la v0.2.

## Decisiones técnicas

- **Node 26 LTS** en local y en CI. TypeScript 6.0.3, porque `typescript-eslint` 8.79 no admite la versión 7.
- **Dependencias, todas de desarrollo:** `@playwright/test` (pruebas), `yaml` (leer la matriz), `typescript` y `@types/node` (tipos), `eslint` y `typescript-eslint` (lint). El JWT falsificado se firma con `node:crypto`.
- **VAmPI no se copia al repo.** Compose lo construye desde su repositorio, fijado al commit.
- **`verify` no levanta contenedores.** Si lo hiciera, ocultaría un contenedor caído. `verify:fresh` recrea el laboratorio y después verifica: es el comando único del README.
- **`verify` tiene sus propias pruebas**, con resultados falsos: error de setup, caso ausente, tiempo agotado e ID que solo aparece en el fragmento de código.
- **Los tests no saben en qué modo están.** El setup anota el modo que declara el destino y `verify` lo compara con el pedido. El lint solo deja a los casos usar `vampi` y `security` e importar de `src/`, y prohíbe `skip`, `fail` y `only`. **No es una barrera total:** `GET /` de VAmPI también dice el modo, así que revisar los casos sigue haciendo falta.
- **Acciones fijadas por SHA completo**, tomado de su repositorio oficial. Sin acciones de terceros: `gitleaks` y `actionlint` se ejecutan con su imagen oficial fijada por digest, sin red y con el repo en solo lectura.
- **Runner `ubuntu-26.04`**, porque trae casi el mismo Compose que el entorno local (5.1.3 y 5.1.2). `actionlint` 1.7.12 aún no conoce esa etiqueta oficial y se declara en `.github/actionlint.yaml`.
- **Un solo worker.** Los dos setups terminan antes de que empiece ningún caso, así que un reinicio de datos nunca borra los de un test en marcha.

## Estructura

```text
compose.yaml            dos modos, solo en 127.0.0.1, con healthcheck
roles-matrix.yaml       fuente de verdad
playwright.config.ts
src/                    matriz, destino permitido, cliente de VAmPI, patrón de caso, veredicto y sus pruebas (*.test.ts)
tests/                  lab.setup.ts, authn.spec.ts, authz.spec.ts
scripts/verify.ts       ejecuta ambos modos y compara con la matriz
scripts/test-target.ts  ejecuta un modo y explica qué rojos son lo esperado
scripts/scan-secrets.ts busca secretos en todo el historial y rechaza análisis incompletos
docs/analysis-authz-01.md
.github/                CI, CodeQL, Dependabot y etiqueta de runner para actionlint
```

## Riesgos y cómo se tratan

| Riesgo | Tratamiento |
|---|---|
| Un error 500 tampoco contiene el secreto y daría un falso verde | El cliente corta el test con un error sin ID ante cualquier 5xx y ante el 200 con el que VAmPI oculta un fallo del login. El test confirma antes que el recurso existe y que la sesión del atacante es válida, y después exige una denegación explícita. Un test verde sin ninguna comprobación de seguridad también se rechaza, y el lint exige que cada una tenga su matcher |
| El 404 de `AUTHZ-01` es igual para un libro inexistente | El dueño lee el libro antes, para probar que existe |
| `AUTHZ-08` pasa sin probar nada si el email se rechaza por formato | El test exige que cambie el email del atacante. Los emails van en minúsculas, sin guiones y en `example.com` |
| Cada operación valida el token por su cuenta, sin una capa común | `AUTHN-02` prueba varias operaciones, no una |
| El fragmento de código de un error muestra un `[ID]` cercano | `verify` mira solo el inicio del mensaje de error |
| Un informe antiguo pasa por nuevo | `verify` borra los informes antes de empezar y exige un resultado por caso, sin reintentos |
| `/createdb` falla por títulos repetidos (23 de 600 llamadas en la fase 1) | Se reintenta y se valida, una sola vez, en el setup |
| Borrar un usuario con libros deja libros huérfanos y `GET /books/v1` pasa a dar 500 para todos | Las víctimas de borrado no tienen libros |
| El estado es compartido entre tests | Cada test crea sus propios usuarios y libros con nombres únicos |
| Un contenedor nuevo responde, pero no tiene tablas | El setup llama siempre a `/createdb`; el healthcheck no basta |
| El commit fijado no fija la imagen base ni todas las dependencias de Python | Compose fija la imagen base por digest; las dependencias sin versión exacta se documentan como límite |
| VAmPI arranca con el depurador de Flask activo | Se publica solo en `127.0.0.1` |
| Una redirección saca una petición del laboratorio | El cliente no sigue redirecciones y solo acepta `127.0.0.1` en los puertos 5001 y 5002 |

## Criterios de cierre por fase

1. **Laboratorio:** tabla «previsto / observado» con la petición y la respuesta de cada caso en ambos modos, y matriz aprobada.
2. **`AUTHZ-01`:** pasa en seguro, falla en vulnerable por `[AUTHZ-01]` y `verify` termina en 0. Además, `verify` termina en error si (a) los dos destinos apuntan al modo seguro o (b) un contenedor está parado. En (a) deben verse dos errores: destino equivocado y caso en verde donde debía fallar.
3. **Todos los casos:** `verify` termina en 0 cinco veces seguidas, cada una con contenedores nuevos.
4. **CI:** los workflows pasan un validador y los mismos comandos funcionan en local. El CI no se da por verde hasta verlo ejecutado en GitHub.
5. **Documentación:** en un clon limpio y siguiendo solo el README, `verify` termina en 0.

## Reglas

- Solo se ataca lo que corre en `127.0.0.1` y levanta este proyecto.
- Ninguna prueba se debilita, se salta ni se borra para que salga verde.
- Las cifras y resultados publicados proceden de ejecuciones reales.
- Nada se publica ni se sube sin petición expresa.
