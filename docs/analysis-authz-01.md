# `AUTHZ-01`: leer el libro privado de otro usuario

> **Este fallo no es un hallazgo mío.** VAmPI lo incluye a propósito y [lo documenta en su README](https://github.com/erev0s/VAmPI/blob/9d79f9dc3cdab2ed27028d52586bf2368cff3aa6/README.md) como «Broken Object Level Authorization». Este análisis explica cómo lo detecta la suite.

## Qué pasa

En VAmPI, cada libro guarda un secreto que solo debería ver su dueño. En modo vulnerable, cualquier usuario con sesión puede leerlo si conoce el título.

El atacante envía la misma petición, con su propio token válido, en los dos modos. Estas son respuestas reales del 2026-12-29:

```http
GET /books/v1/book064d56
Authorization: Bearer <token del atacante>
```

Modo vulnerable:

```http
200
{"book_title": "book064d56", "owner": "owner064d56", "secret": "secret064d56"}
```

Modo seguro:

```http
404
{"status": "fail", "message": "Book not found!"}
```

## Causa

El endpoint comprueba **quién** hace la petición, pero no **si puede ver ese libro**:

- **[Versión vulnerable, líneas 50 a 60](https://github.com/erev0s/VAmPI/blob/9d79f9dc3cdab2ed27028d52586bf2368cff3aa6/api_views/books.py#L50-L60):** valida el token y busca el libro solo por el título. La identidad del token no se usa en la búsqueda.
- **[Versión corregida, líneas 61 a 72](https://github.com/erev0s/VAmPI/blob/9d79f9dc3cdab2ed27028d52586bf2368cff3aa6/api_views/books.py#L61-L72):** obtiene el usuario del token y busca el libro por título **y** dueño.

## Impacto

Cualquiera puede leer los secretos de todos los libros. No hace falta adivinar nada: el registro es abierto y `GET /books/v1` publica los títulos y sus dueños sin pedir token. El fallo permite leer, no modificar.

## Cómo lo detecta la prueba

[El test](../tests/authz.spec.ts) crea un dueño, un atacante y un libro con un secreto único. Después comprueba, en este orden:

1. El dueño lee su secreto. Así se sabe que el libro existe.
2. El atacante tiene una sesión válida. Así, una denegación no puede deberse a un token roto.
3. **`[AUTHZ-01]` La respuesta al atacante no contiene el secreto.**
4. La API deniega con un 401, 403 o 404.

## Por qué falla por el motivo correcto

- **Solo el paso 3 lleva el ID del caso.** `verify` acepta un rojo únicamente si todos sus errores empiezan por `[AUTHZ-01]`. Un contenedor caído, un error 5xx o una preparación fallida no lo llevan.
- **El rojo contiene la prueba.** El mensaje muestra el secreto, que es aleatorio y se creó en esa misma ejecución.
- **El verde también está vigilado.** Los pasos 1, 2 y 4 impiden que el test pase porque el libro no exista, la sesión esté rota o el servidor falle.

## Corrección

Filtrar por el dueño en la propia consulta, con la identidad del token y nunca con un dato que envíe el cliente. Es lo que hace el modo seguro. Responder 404, y no 403, evita además confirmar que el libro existe, aunque aquí la lista pública ya lo revela.

**La corrección no basta por sí sola.** La clave que firma los tokens está publicada en el código (`AUTHN-03`). Con un token falsificado a nombre del dueño, el secreto también se lee en modo seguro; [está comprobado](lab-verification.md#el-modo-seguro-no-es-seguro).

## Referencias OWASP

- [ASVS 5.0.0, requisito 8.2.2](https://github.com/OWASP/ASVS/blob/v5.0.0_release/5.0/en/0x17-V8-Authorization.md): acceso a cada dato solo con permiso explícito.
- [API1:2023, Broken Object Level Authorization](https://github.com/OWASP/API-Security/blob/master/editions/2023/en/0xa1-broken-object-level-authorization.md).
