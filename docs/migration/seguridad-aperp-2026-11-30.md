# Adaptación de Seguridad APERP a ADP Casino

## Procesos trasladados

- CRUD de Usuarios con empresa destino explícita y sesión original intacta.
- Alta directa desde `/seguridad/usuarios` con el botón `Crear en empresa`: el
  formulario reutiliza Usuarios y exige seleccionar la empresa destino antes de
  llamar a `usuariosPorEmpresa/insert`. La empresa conectada sigue en la sesión.
- El alta exige correo válido y conserva la misma combinación de `UsuLogin`, correo
  y RUT entre empresas. La edición de correo o RUT vuelve a validar esa combinación.
  El login ofrece las empresas después de validar la clave; una discrepancia histórica
  de login entre empresas no impide elegir la empresa hasta regularizarla.
- Administración de roles para el usuario en esa empresa.
- Consulta paginada y buscable de los usuarios vinculados a un rol.
- Conservación de acciones `ASIGPROG1` al guardar programas que siguen en la plantilla.
- Actualización confirmada del rol que elimina programas directos obsoletos, dentro de
  una transacción. La acción para una empresa exige un usuario concreto.
- Menú capaz de usar la URL React exacta de `PROGRAM.ProgNomGX` cuando comienza con
  `/`; los llamados GeneXus de Casino conservan su traducción existente.

La adaptación usa las tablas de Seguridad de Casino, `G_Emp`, `SEGUSUEMP` y
`SEGUSUCRED`. El inicio con correo, la cookie `HttpOnly`, el límite de intentos y
la autorización administrativa de Casino se conservan. Las pantallas usan MUI y
el tema de Casino.

## Migración de identidad aplicada en la base local

El 2026-11-30, `BDADP_CASINO` tenía 74 filas en `USUARIOS`, 75 en `SEGUSUEMP` y 74
en `SEGUSUCRED`. Las dos primeras tablas de identidad seguían con llave por
`UsuLogin`, sin `GECODEMP`. La cuenta `17526007` estaba asociada a las empresas 1
(principal) y 6100. El código vigente de Casino ya consultaba ambas tablas por
`(GECODEMP, UsuLogin)`.

La migración anterior `database/20261123_usuarios_empresa_pk.sql` se detenía
ante una cuenta de varias empresas. La aclaración del usuario confirmó que
`USUARIOS` debe usar `(GECODEMP, UsuLogin)` y que correo más empresa seleccionada
resuelven el `UsuLogin` al iniciar sesión. La migración transaccional
`database/20261130_usuarios_empresa_pk_compartida.sql` asignó la fila principal
a la empresa 1 y duplicó la ficha y el hash vigente de `17526007` para 6100.
Las credenciales quedan independientes desde ese momento. El resultado local
fue 75 usuarios, 75 membresías y 75 credenciales. El programa 1/1/7 se registró
después mediante `database/20261130_seguridad_usuarios_empresa.sql`.

Los joins de Casino que consultaban `USUARIOS` solo por login se acotaron por
`GECODEMP`. La vista `SSP06VWSolicitanteHistorico` también se ajustó para evitar
duplicar solicitantes cuando un login existe en dos empresas.

## Rutas de los CRUD de Seguridad

El script `database/20261130_seguridad_program_rutas_react.sql` se aplicó en la
base local el 2026-11-30. Deja `PROGRAM.ProgNomGX` de 1/1/1–7 en las rutas React
de Empresas, Sistemas, Módulos, Programas, Usuarios, Roles y Usuarios por empresa.
Solo Empresas tenía una ruta obsoleta (`/maestros-gx/empresas`); los otros seis
programas ya coincidían. No se modificaron programas ajenos a esos siete CRUD.

En Seguridad > Programas, el tipo se elige como `1 - Programa` o `2 - Sistema`.
El campo `ProgNomGX` usa el límite real de `char(100)` de la base local y muestra
un contador al editarlo. APERP llama al tipo 1 `Usuarios`, permite solo 1 y 2
en su CRUD y muestra en el menú únicamente el tipo 1; su base local no contiene
tipo 0. Casino conserva sin modificar el registro 55/1/91 de tipo 0, usado como
permiso sin menú. Las nuevas altas y ediciones de Casino aceptan solo 1 y 2.

## Verificación técnica

- Backend: 66 pruebas correctas con `node --test` después de la migración.
- La lectura integrada confirmó PK `(GECODEMP, UsuLogin)`, correo que resuelve
  `17526007` en las dos empresas, ninguna membresía o credencial huérfana,
  vista histórica acotada por empresa y menú 1/1/7 visible para `ADMINFULL`
  en ambas empresas.
- `npm run verify:casino` se detuvo por datos de Personas ajenos a este cambio:
  encontró 11 filas de `FPPersonas` y su mínimo configurado es 9.186.
- Frontend: ESLint dirigido sin errores; se omitieron únicamente las advertencias
  de Prettier sobre finales de línea preexistentes.
- El 2026-11-30 se restauró `@mui/x-date-pickers` 8.27.0 en `node_modules`.
  El build de Vite pasó y el servidor local respondió 200 para la página y
  `ChileDatePicker.jsx`.
- No se realizó una prueba funcional con usuarios de negocio ni se ingresó una
  clave real desde el agente.
