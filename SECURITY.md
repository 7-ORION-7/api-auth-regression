# Seguridad

## Este proyecto ejecuta software vulnerable a propósito

El laboratorio levanta [VAmPI](https://github.com/erev0s/VAmPI), una API insegura por diseño que además lleva activo el depurador de Flask.

- Sus puertos solo se publican en `127.0.0.1`. No cambies esa parte de `compose.yaml`.
- No uses contraseñas ni datos reales en el laboratorio.
- Apágalo al terminar con `npm run lab:down`.

## Uso permitido

Los tests lanzan ataques reales. Úsalos solo contra el laboratorio de este repositorio. El código rechaza otros destinos, y probar un sistema ajeno sin autorización puede ser delito.

## Qué no hay que informar

Los fallos de VAmPI son intencionados, también los que siguen presentes en modo seguro. Están descritos en el [README](README.md).

Tampoco son secretos reales las contraseñas de `docs/lab-verification.md`, la clave `random` ni las cuentas de ejemplo de VAmPI.

## Cómo informar de un problema de este repositorio

Interesan, por ejemplo, una forma de que la suite ataque un destino fuera del laboratorio, un fallo que haga que `verify` dé por bueno un resultado falso o un problema en los workflows.

Usa el aviso privado de vulnerabilidades de GitHub: pestaña **Security** y botón **Report a vulnerability**. No abras un issue público con los detalles.

Solo se mantiene la rama `main`.
