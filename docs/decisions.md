# Decisiones, riesgos y límites

Por qué la suite está hecha así, qué podía salir mal y cómo se comprobó. Los casos y los resultados están en el [README](../README.md).

## Clasificación de los casos

- **`AUTHZ-04` demuestra el impacto de `AUTHZ-03`, no otro fallo.** El borrado sí comprueba el rol; lo que falla es el registro. La [matriz](../roles-matrix.yaml) lo marca con `chained_from: AUTHZ-03`. Son 5 casos `regression` y 4 causas.
- **`AUTHZ-02` da rojo solo si** la víctima ya no entra con su contraseña y la del atacante sí abre su cuenta. Si no funciona ninguna de las dos, la cuenta está rota o borrada, y ese es otro problema.
- **`AUTHN-03` no se mapea a ASVS 9.1.1.** VAmPI verifica la firma, pero su clave está en el código fuente: el fallo es de gestión de secretos. Es el residual más grave. En modo seguro, un token falso de `admin` borra usuarios y uno del dueño lee su libro.
- **ASVS 6.3.8 es de nivel 3**, el más exigente. La enumeración de usuarios queda sin categoría en API 2023 porque los criterios de API2 no la mencionan.
- **`AUTHZ-10` está retirado** (`GET /users/v1` sin token). [El README de VAmPI](https://github.com/erev0s/VAmPI/blob/9d79f9dc3cdab2ed27028d52586bf2368cff3aa6/README.md) presenta esa lista pública como función prevista, no como fallo. Un ID no se reutiliza aunque el caso se descarte.

Fuentes: [ASVS 5.0.0](https://github.com/OWASP/ASVS/tree/v5.0.0_release/5.0/en) y [API Security Top 10 2023](https://github.com/OWASP/API-Security/tree/master/editions/2023/en).

## Decisiones técnicas

**Pruebas**

- **Los tests no saben en qué modo están.** El setup anota el modo que declara el destino y `verify` lo compara con el pedido. El lint solo deja a los casos usar `vampi` y `security` e importar de `src/`, y prohíbe `skip`, `fail` y `only`. **No es una barrera total:** `GET /` de VAmPI también dice el modo, así que revisar los casos sigue haciendo falta.
- **`verify` no levanta contenedores.** Si lo hiciera, ocultaría un contenedor caído. `verify:fresh` recrea el laboratorio y después verifica.
- **`verify` tiene sus propias pruebas**, con resultados falsos: error de setup, caso ausente, tiempo agotado e ID que solo aparece en el fragmento de código.
- **Un solo worker.** Los dos setups terminan antes de que empiece ningún caso, así que un reinicio de datos nunca borra los de un test en marcha.

**Dependencias**

- **VAmPI no se copia al repo.** Compose lo construye desde su repositorio, fijado al commit.
- **Todas son de desarrollo:** `@playwright/test` (pruebas), `yaml` (leer la matriz), `typescript` y `@types/node` (tipos), `eslint` y `typescript-eslint` (lint). El JWT falsificado se firma con `node:crypto`.
- **Node 26 LTS** en local y en CI. TypeScript 6.0.3, porque `typescript-eslint` 8.79 no admite la versión 7.

**CI**

- **Acciones fijadas por SHA completo**, tomado de su repositorio oficial. Sin acciones de terceros: `gitleaks` y `actionlint` se ejecutan con su imagen oficial fijada por digest, sin red y con el repo en solo lectura.
- **`gitleaks` falla en abierto.** Si git no puede leer parte del historial, dice `no leaks found` y termina en 0. `npm run scan:secrets` rechaza esos análisis incompletos y los clones sin historial completo, y mira también lo que añade un commit de merge.
- **Runner `ubuntu-26.04`**, porque trae casi el mismo Compose que el entorno local (5.1.3 y 5.1.2). `actionlint` 1.7.12 aún no conoce esa etiqueta oficial y se declara en `.github/actionlint.yaml`.

## Riesgos y cómo se tratan

| Riesgo | Tratamiento |
|---|---|
| Un error 500 tampoco contiene el secreto y daría un falso verde | El cliente corta el test con un error sin ID ante cualquier 5xx y ante el 200 con el que VAmPI oculta un fallo del login. El test confirma antes que el recurso existe y que la sesión del atacante es válida, y después exige una denegación explícita. Un test verde sin ninguna comprobación de seguridad también se rechaza, y el lint exige que cada una tenga su matcher |
| El 404 de `AUTHZ-01` es igual para un libro inexistente | El dueño lee el libro antes, para probar que existe |
| `AUTHZ-08` pasa sin probar nada si el email se rechaza por formato | El test exige que cambie el email del atacante. Los emails van en minúsculas, sin guiones y en `example.com` |
| Cada operación valida el token por su cuenta, sin una capa común | `AUTHN-02` prueba varias operaciones, no una |
| El fragmento de código de un error muestra un `[ID]` cercano | `verify` mira solo el inicio del mensaje de error |
| Un informe antiguo pasa por nuevo | `verify` borra los informes antes de empezar y exige un resultado por caso, sin reintentos |
| `/createdb` falla por títulos repetidos (23 de 600 llamadas en una prueba) | Se reintenta y se valida, una sola vez, en el setup |
| Borrar un usuario con libros deja libros huérfanos y `GET /books/v1` pasa a dar 500 para todos | Las víctimas de borrado no tienen libros |
| El estado es compartido entre tests | Cada test crea sus propios usuarios y libros con nombres únicos |
| Un contenedor nuevo responde, pero no tiene tablas | El setup llama siempre a `/createdb`; el healthcheck no basta |
| El commit fijado no fija la imagen base ni todas las dependencias de Python | Compose fija la imagen base por digest; las dependencias sin versión exacta se documentan como límite |
| VAmPI arranca con el depurador de Flask activo | Se publica solo en `127.0.0.1` |
| Una redirección saca una petición del laboratorio | El cliente no sigue redirecciones y solo acepta `127.0.0.1` en los puertos 5001 y 5002 |

## Cómo se comprobó

- **Resultado estable.** `verify:fresh` terminó en 0 cinco veces seguidas, con contenedores nuevos y los 26 resultados esperados: 13 casos en 2 modos.
- **`verify` sabe decir que no.** Termina en error si los dos destinos están en modo seguro o si un contenedor está parado.
- **Los `control` pueden dar rojo.** Al sabotear cada uno (por ejemplo, borrar siendo admin en `AUTHZ-06`), los 5 fallaron por su propio ID.
- **Los `residual` pueden dar verde.** Al corregir los 3 fallos dentro de un contenedor desechable, sus tests pasaron sin cambiarlos.
- **Dos arquitecturas.** Las pruebas han pasado en arm64, en local, y en amd64, en GitHub (2026-12-30).
- **CodeQL, sin alertas** (2026-12-30): 87 reglas para TypeScript y 17 para los workflows. Eso no demuestra que no haya fallos, y VAmPI queda fuera porque su código no está aquí. Necesita que el repositorio sea público: mientras es privado, no puede subir los resultados y sale en rojo.

El sabotaje y la corrección fueron comprobaciones manuales de un solo uso; no están automatizadas.

## Revisión independiente

La hizo un subagente de IA que no había visto el desarrollo. Encontró 8 problemas. Los 7 corregidos se probaron con el mismo ataque sobre el código anterior y el nuevo.

| # | Problema | Antes | Ahora |
|---|---|---|---|
| 1 | VAmPI responde 200 cuando falla su login, y `AUTHZ-02` y `AUTHZ-04` lo contaban como detección | `VERIFIED` | `NOT VERIFIED`. Afectaba también al login de `AUTHN-01` |
| 2 | `scan:secrets` daba por buenos un clon superficial y un secreto añadido en un merge | código 0 | código 1 en los dos |
| 3 | `security()` sin matcher contaba como comprobación | lint lo aceptaba | lint lo rechaza |
| 4 | Un caso podía leer su destino o usar otro cliente HTTP | lint lo aceptaba | lint lo rechaza |
| 5 | La documentación decía que las pruebas de `verify` cubrían un setup fallido, y no era así | sin prueba | con prueba |
| 6 | El setup enviaba `/createdb` a un servicio sin identificar | 3 peticiones | 1, la que lo identifica |
| 7 | Con el reloj del equipo adelantado 5 s, `AUTHN-03` habría dado un verde falso | token rechazado por la fecha | token aceptado |
| 8 | El canal de `SECURITY.md` no existe hasta activarlo en GitHub | sin anotar | pendiente al publicar |

## Límites y fuera de alcance

- **`verify` no juzga las comprobaciones.** Comprueba que un rojo viene de la comprobación correcta, no que esa comprobación esté bien pensada.
- **Dependabot no lo actualiza todo.** Cubre las acciones y los paquetes de npm. El commit de VAmPI y los digests de la imagen base, `gitleaks` y `actionlint` se actualizan a mano.
- **Inyección SQL:** es validación de entradas, no autenticación ni autorización.
- **ReDoS:** afecta a la disponibilidad.
- **Límite de peticiones y fuerza bruta:** VAmPI no tiene ningún límite en ninguno de los dos modos, y probarlo bien haría la suite lenta e inestable.
- **Diferencias de tiempo en el login:** `AUTHN-01` compara respuestas, no tiempos.
- **crAPI y DVGA**, otras APIs vulnerables a propósito, quedan para la v0.2.

## Estructura

```text
compose.yaml            dos modos, solo en 127.0.0.1, con healthcheck
roles-matrix.yaml       fuente de verdad de los casos
playwright.config.ts
src/                    matriz, destino permitido, cliente de VAmPI, patrón de caso, veredicto y sus pruebas (*.test.ts)
tests/                  lab.setup.ts, authn.spec.ts, authz.spec.ts
scripts/verify.ts       ejecuta ambos modos y compara con la matriz
scripts/test-target.ts  ejecuta un modo y explica qué rojos son lo esperado
scripts/scan-secrets.ts busca secretos en todo el historial y rechaza análisis incompletos
docs/                   análisis de AUTHZ-01, evidencia del laboratorio y este documento
.github/                CI, CodeQL, Dependabot y etiqueta de runner para actionlint
```
