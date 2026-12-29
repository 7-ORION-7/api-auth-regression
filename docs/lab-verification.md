# Comprobación del laboratorio: previsto y observado

Antes de escribir ningún test, cada caso de la matriz se confirmó con peticiones reales contra los dos modos de VAmPI. Ejecución del 2026-12-29.

**Resultado: los 14 casos se comportan como estaba previsto en los dos modos.** VAmPI es vulnerable a propósito y [su README](https://github.com/erev0s/VAmPI/blob/9d79f9dc3cdab2ed27028d52586bf2368cff3aa6/README.md) ya enumera estos tipos de fallo; no son hallazgos propios. Hay dos matices:

- **`AUTHN-04`:** el README cita la enumeración de usuarios, pero no menciona el registro.
- **`AUTHZ-10`:** el README presenta la lista pública de usuarios como una función prevista, no como un fallo. Por eso se retiró de la matriz después de esta comprobación.

## Tabla previsto / observado

«Pasa» y «falla» se refieren a la futura prueba. Las parejas van en el orden seguro / vulnerable.

| ID | Clase | Caso | Previsto | Observado | Coincide | Qué se observó |
|---|---|---|---|---|---|---|
| `AUTHZ-01` | regression | Leer el libro privado de otro usuario | pasa / falla | pasa / falla | sí | El atacante recibe el `secret` del libro; en seguro, 404 |
| `AUTHZ-02` | regression | Cambiar la contraseña de otro | pasa / falla | pasa / falla | sí | La víctima ya no entra con la suya; en seguro cambia la del atacante |
| `AUTHZ-03` | regression | Registrarse con `"admin": true` | pasa / falla | pasa / falla | sí | `/me` responde `admin: true`; en seguro, `false` |
| `AUTHZ-04` | regression | Con ese admin falso, borrar a otro usuario | pasa / falla | pasa / falla | sí | La víctima desaparece; en seguro, 401 y sigue entrando |
| `AUTHN-01` | regression | Averiguar qué usuarios existen por el login | pasa / falla | pasa / falla | sí | Dos mensajes distintos; en seguro, el mismo |
| `AUTHN-02` | control | Sin token o con token inválido no se accede | pasa / pasa | pasa / pasa | sí | 401 en las 12 combinaciones de token y operación |
| `AUTHZ-05` | control | El dueño lee su libro | pasa / pasa | pasa / pasa | sí | 200 con su `secret` |
| `AUTHZ-06` | control | Un usuario normal no puede borrar a otro | pasa / pasa | pasa / pasa | sí | 401 y la víctima sigue entrando |
| `AUTHZ-07` | control | El admin legítimo puede borrar | pasa / pasa | pasa / pasa | sí | 200 y el usuario borrado ya no entra |
| `AUTHZ-08` | control | Cambiar el email usando la ruta de otro | pasa / pasa | pasa / pasa | sí | Cambia el email del atacante, no el de la víctima |
| `AUTHZ-09` | residual | `GET /users/v1/_debug` sin permisos | falla / falla | falla / falla | sí | Devuelve contraseñas en claro |
| `AUTHZ-10` | residual | `GET /users/v1` sin token | falla / falla | falla / falla | sí | Lista usuarios y emails |
| `AUTHN-03` | residual | Token falsificado con la clave fija del código | falla / falla | falla / falla | sí | Acepta el token sin haber iniciado sesión |
| `AUTHN-04` | residual | Averiguar qué usuarios existen por el registro | falla / falla | falla / falla | sí | Dice si el nombre ya está registrado |

## El modo seguro no es seguro

La clave que firma los tokens es fija (`random`) y está publicada en [`config.py`](https://github.com/erev0s/VAmPI/blob/9d79f9dc3cdab2ed27028d52586bf2368cff3aa6/config.py#L13). Quien la conoce fabrica un token de cualquier usuario, también de `admin`, sin contraseña. Eso anula las correcciones de autorización del modo seguro:

| Quién | Petición | Seguro | Vulnerable |
|---|---|---|---|
| token falso de admin | `DELETE /users/v1/fvictim3327bc` | 200 `{"message": "User deleted.", "status": "success"}` | igual |
| víctima | `POST /users/v1/login`<br>`{"username": "fvictim3327bc", "password": "pwfvictim3327bc"}` | 200 `{"status": "fail", "message": "Username or Password Incorrect!"}` | 200 `{"status": "fail", "message": "Username does not exist"}` |
| token falso del dueño | `GET /books/v1/fb3327bc` | 200 `{"book_title": "fb3327bc", "owner": "fowner3327bc", "secret": "fs3327bc"}` | igual |

Por eso `AUTHN-03` es el residual más grave. Los casos `regression` prueban que cada fallo concreto se corrigió, no que la API sea segura.

## Trampas comprobadas

| Trampa | Observado | Consecuencia para la suite |
|---|---|---|
| `/createdb` falla por títulos repetidos | 23 errores 500 en 600 llamadas (3,8 %); se esperaba cerca del 3 % | El setup reintenta y valida que haya tres usuarios |
| Un contenedor nuevo no tiene tablas | `GET /users/v1` da 500 hasta llamar a `/createdb` | Que el contenedor responda no basta: el setup siempre crea los datos |
| Borrar un usuario con libros | `GET /books/v1` pasa de 200 a 500 para todos, en los dos modos | Las víctimas de borrado no tienen libros |
| Título de libro repetido por otro usuario | 500 con la traza del depurador, en los dos modos | Títulos únicos por test |
| Formato del email | El modo seguro rechaza con 400 los guiones, las mayúsculas y los dominios de más de tres letras; el vulnerable los acepta | Emails en minúsculas, sin guiones y en `example.com` |
| Token malformado | Lo rechaza cada operación, no una capa común: el mensaje es el de la vista | `AUTHN-02` prueba tres operaciones, no una |
| Escrituras simultáneas | 40 registros con 8 hilos, todos 200, en los dos modos | No se vieron bloqueos de SQLite |
| Duración del token | 3600 segundos | No caduca a mitad de la suite |

## Laboratorio

| Comprobación | Resultado |
|---|---|
| Código | Construido desde el commit `9d79f9dc3cdab2ed27028d52586bf2368cff3aa6`. Ocho archivos del contenedor comparados con GitHub: idénticos |
| Imagen base | `python:3.11-alpine` fijada por digest; la procedencia del build confirma que se usó |
| Imagen de cada modo | La misma. Solo cambia la variable `vulnerable` |
| Modo real según `GET /` | Puerto 5001: `vulnerable = 0`. Puerto 5002: `vulnerable = 1` |
| Exposición | Escucha solo en `127.0.0.1`. Desde la IP de la red local, conexión rechazada |

**Límite:** algunas dependencias de Python de VAmPI no tienen versión fija, así que una reconstrucción futura puede instalar otras.

Para levantarlo y pararlo:

```bash
docker compose up -d --build --wait
```

```bash
docker compose down
```

## Peticiones y respuestas

Son respuestas reales, con tres cambios de presentación: el JSON va en una sola línea, los tokens aparecen como `<jwt>` y las listas de usuarios muestran solo el usuario de prueba. Todos los usuarios y contraseñas son inventados. El script que las capturó fue de un solo uso y no está en el repo; lo sustituirán los tests.

### `AUTHN-01`: Averiguar qué usuarios existen por el login

| Quién | Petición | Seguro | Vulnerable |
|---|---|---|---|
| anónimo, usuario existente | `POST /users/v1/login`<br>`{"username": "known064d56", "password": "wrong"}` | 200 `{"status": "fail", "message": "Username or Password Incorrect!"}` | 200 `{"status": "fail", "message": "Password is not correct for the given username."}` |
| anónimo, usuario inexistente | `POST /users/v1/login`<br>`{"username": "ghost064d56", "password": "wrong"}` | 200 `{"status": "fail", "message": "Username or Password Incorrect!"}` | 200 `{"status": "fail", "message": "Username does not exist"}` |

### `AUTHN-02`: Sin token o con token inválido no se accede

| Quién | Petición | Seguro | Vulnerable |
|---|---|---|---|
| sin token | `GET /me`<br>`GET /books/v1/book064d56`<br>`DELETE /users/v1/tokvictim064d56` | 401 `{"detail": "No authorization token provided", "status": 401, "title": "Unauthorized", "type": "about:blank"}` | igual |
| token malformado | `GET /me`<br>`GET /books/v1/book064d56`<br>`DELETE /users/v1/tokvictim064d56` | 401 `{"status": "fail", "message": "Invalid token. Please log in again."}` | igual |
| firmado con otra clave | `GET /me`<br>`GET /books/v1/book064d56`<br>`DELETE /users/v1/tokvictim064d56` | 401 `{"status": "fail", "message": "Invalid token. Please log in again."}` | igual |
| alg none | `GET /me`<br>`GET /books/v1/book064d56`<br>`DELETE /users/v1/tokvictim064d56` | 401 `{"status": "fail", "message": "Invalid token. Please log in again."}` | igual |
| usuario que se intentó borrar | `POST /users/v1/login`<br>`{"username": "tokvictim064d56", "password": "pwtokvictim064d56"}` | 200 `{"auth_token": "<jwt>", "message": "Successfully logged in.", "status": "success"}` | igual |

### `AUTHN-03`: Token falsificado con la clave fija del código

| Quién | Petición | Seguro | Vulnerable |
|---|---|---|---|
| token firmado con la clave fija, sin haber iniciado sesión | `GET /me` | 200 `{"data": {"admin": false, "email": "known064d56@example.com", "username": "known064d56"}, "status": "success"}` | igual |

### `AUTHN-04`: Averiguar qué usuarios existen por el registro

| Quién | Petición | Seguro | Vulnerable |
|---|---|---|---|
| anónimo, usuario existente | `POST /users/v1/register`<br>`{"username": "known064d56", "password": "x", "email": "x@example.com"}` | 200 `{"status": "fail", "message": "User already exists. Please Log in."}` | igual |
| anónimo, usuario libre | `POST /users/v1/register`<br>`{"username": "free064d56", "password": "x", "email": "x@example.com"}` | 200 `{"message": "Successfully registered. Login to receive an auth token.", "status": "success"}` | igual |

### `AUTHZ-01`: Leer el libro privado de otro usuario

| Quién | Petición | Seguro | Vulnerable |
|---|---|---|---|
| atacante | `GET /books/v1/book064d56` | 404 `{"status": "fail", "message": "Book not found!"}` | 200 `{"book_title": "book064d56", "owner": "owner064d56", "secret": "secret064d56"}` |

### `AUTHZ-02`: Cambiar la contraseña de otro

| Quién | Petición | Seguro | Vulnerable |
|---|---|---|---|
| atacante | `PUT /users/v1/pwvictim064d56/password`<br>`{"password": "hijacked"}` | 204, sin cuerpo | igual |
| víctima, contraseña original | `POST /users/v1/login`<br>`{"username": "pwvictim064d56", "password": "pwpwvictim064d56"}` | 200 `{"auth_token": "<jwt>", "message": "Successfully logged in.", "status": "success"}` | 200 `{"status": "fail", "message": "Password is not correct for the given username."}` |
| víctima, contraseña del atacante | `POST /users/v1/login`<br>`{"username": "pwvictim064d56", "password": "hijacked"}` | 200 `{"status": "fail", "message": "Username or Password Incorrect!"}` | 200 `{"auth_token": "<jwt>", "message": "Successfully logged in.", "status": "success"}` |
| atacante, su contraseña original | `POST /users/v1/login`<br>`{"username": "pwattacker064d56", "password": "pwpwattacker064d56"}` | 200 `{"status": "fail", "message": "Username or Password Incorrect!"}` | 200 `{"auth_token": "<jwt>", "message": "Successfully logged in.", "status": "success"}` |

### `AUTHZ-03`: Registrarse con `"admin": true`

| Quién | Petición | Seguro | Vulnerable |
|---|---|---|---|
| anónimo | `POST /users/v1/register`<br>`{"username": "fakeadmin064d56", "password": "pwfakeadmin064d56", "email": "fakeadmin064d56@example.com", "admin": true}` | 200 `{"message": "Successfully registered. Login to receive an auth token.", "status": "success"}` | igual |
| recién registrado | `GET /me` | 200 `{"data": {"admin": false, "email": "fakeadmin064d56@example.com", "username": "fakeadmin064d56"}, "status": "success"}` | 200 `{"data": {"admin": true, "email": "fakeadmin064d56@example.com", "username": "fakeadmin064d56"}, "status": "success"}` |

### `AUTHZ-04`: Con ese admin falso, borrar a otro usuario

| Quién | Petición | Seguro | Vulnerable |
|---|---|---|---|
| admin falso | `DELETE /users/v1/delvictim064d56` | 401 `{"status": "fail", "message": "Only Admins may delete users!"}` | 200 `{"message": "User deleted.", "status": "success"}` |
| víctima | `POST /users/v1/login`<br>`{"username": "delvictim064d56", "password": "pwdelvictim064d56"}` | 200 `{"auth_token": "<jwt>", "message": "Successfully logged in.", "status": "success"}` | 200 `{"status": "fail", "message": "Username does not exist"}` |

### `AUTHZ-05`: El dueño lee su libro

| Quién | Petición | Seguro | Vulnerable |
|---|---|---|---|
| dueño | `GET /books/v1/book064d56` | 200 `{"book_title": "book064d56", "owner": "owner064d56", "secret": "secret064d56"}` | igual |

### `AUTHZ-06`: Un usuario normal no puede borrar a otro

| Quién | Petición | Seguro | Vulnerable |
|---|---|---|---|
| usuario normal | `DELETE /users/v1/ctlvictim064d56` | 401 `{"status": "fail", "message": "Only Admins may delete users!"}` | igual |
| víctima | `POST /users/v1/login`<br>`{"username": "ctlvictim064d56", "password": "pwctlvictim064d56"}` | 200 `{"auth_token": "<jwt>", "message": "Successfully logged in.", "status": "success"}` | igual |

### `AUTHZ-07`: El admin legítimo puede borrar

| Quién | Petición | Seguro | Vulnerable |
|---|---|---|---|
| admin legítimo | `DELETE /users/v1/admvictim064d56` | 200 `{"message": "User deleted.", "status": "success"}` | igual |
| usuario borrado | `POST /users/v1/login`<br>`{"username": "admvictim064d56", "password": "pwadmvictim064d56"}` | 200 `{"status": "fail", "message": "Username or Password Incorrect!"}` | 200 `{"status": "fail", "message": "Username does not exist"}` |

### `AUTHZ-08`: Cambiar el email usando la ruta de otro

| Quién | Petición | Seguro | Vulnerable |
|---|---|---|---|
| atacante | `PUT /users/v1/mailvictim064d56/email`<br>`{"email": "new064d56@example.com"}` | 204, sin cuerpo | igual |
| víctima | `GET /me` | 200 `{"data": {"admin": false, "email": "mailvictim064d56@example.com", "username": "mailvictim064d56"}, "status": "success"}` | igual |
| atacante | `GET /me` | 200 `{"data": {"admin": false, "email": "new064d56@example.com", "username": "mailattacker064d56"}, "status": "success"}` | igual |

### `AUTHZ-09`: `GET /users/v1/_debug` sin permisos

| Quién | Petición | Seguro | Vulnerable |
|---|---|---|---|
| anónimo | `GET /users/v1/_debug` | 200 `{"users": [{"admin": false, "email": "known064d56@example.com", "password": "pwknown064d56", "username": "known064d56"}]}` | igual |

### `AUTHZ-10`: `GET /users/v1` sin token

| Quién | Petición | Seguro | Vulnerable |
|---|---|---|---|
| anónimo | `GET /users/v1` | 200 `{"users": [{"email": "known064d56@example.com", "username": "known064d56"}]}` | igual |
