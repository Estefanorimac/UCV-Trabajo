# Talento Sin Barreras

Plataforma de empleabilidad inclusiva. Conecta candidatos y empresas por habilidades reales y condiciones de trabajo, no solo por títulos o experiencia formal.

Sirve para personas con discapacidad, personas neurodivergentes y jóvenes o adultos sin experiencia previa. Nadie tiene que indicar un diagnóstico médico.

## Requisitos

- Node.js 22.13 o superior (recomendado: Node.js 24 o 26 LTS). La base usa el módulo `node:sqlite`, que ya viene con Node.
- pnpm 9 o superior.

## Instalación

En la carpeta del proyecto:

```powershell
pnpm install
```

La base SQLite se crea sola la primera vez que arranca la API, con cuentas y vacantes de demostración.

## Ejecutar

Desarrollo (web en el puerto 5173 y API en el puerto 3001):

```powershell
pnpm dev
```

Abre [http://localhost:5173](http://localhost:5173).

Producción (compila la web y la sirve junto con la API):

```powershell
pnpm start
```

Abre [http://localhost:3001](http://localhost:3001).

Volver a cargar los datos de demostración solo si la base está vacía:

```powershell
pnpm seed
```

Para empezar de cero, detén la app y borra la carpeta `Backend/data`.

## Cuentas de demostración

La contraseña de las tres es `Demo1234`.

| Correo | Tipo | Para qué sirve |
| --- | --- | --- |
| ana.demo@tsb.demo | Candidato | Perfil completo. En Empleos se ve el porcentaje de compatibilidad. |
| brujula.demo@tsb.demo | Empresa | Cooperativa Brújula. Tiene varias vacantes. |
| lumen.demo@tsb.demo | Empresa | Estudio Lumen. Tiene la vacante de redes. |

También puedes registrar cuentas nuevas de candidato y de empresa.

## Qué probar

1. Entra como `ana.demo@tsb.demo`.
2. Abre Empleos y revisa el porcentaje y el motivo del match.
3. Entra a una vacante y postula.
4. Sal y entra como `brujula.demo@tsb.demo`.
5. En el panel, abre **Ver personas** en esa vacante. Ana aparece como postulante, con el mismo porcentaje.
6. Publica otra vacante con habilidades y ajustes del entorno.
7. Crea una cuenta nueva de cada tipo desde **Crear cuenta**.

## Cómo se calcula el match

El porcentaje sale de cuatro campos, no de un diagnóstico:

- Habilidades en común: 55%
- Modalidad (presencial, remoto, híbrido o flexible): 20%
- Ajustes de accesibilidad que la persona pidió y la vacante ofrece: 15%
- Horario: 10%

La ficha explica cada parte. Si la persona no pidió ajustes, ese punto no resta.

El correo del candidato solo lo ve la empresa cuando la persona postula. Si activa “perfil visible”, la empresa puede ver habilidades y condiciones cuando el match llega al menos a 45%, sin el correo.

## Variables de entorno

Están en `Backend/.env`. El ejemplo está en `Backend/.env.example`.

| Variable | Uso |
| --- | --- |
| `PORT` | Puerto de la API. En desarrollo el proxy de Vite apunta a `3001`. |
| `JWT_SECRET` | Secreto de las sesiones. Cámbialo antes de publicar. |
| `CLIENT_ORIGIN` | Orígenes extra del frontend, separados por coma. |
| `DATABASE_PATH` | Ruta del archivo SQLite. |

La API escucha en `0.0.0.0`. En producción, el mismo proceso sirve la web y la API. CORS permite localhost, los orígenes de `CLIENT_ORIGIN` y el mismo host que está sirviendo la app.

## Estructura

```text
Frontend        React y Vite
Backend         Express, autenticación y SQLite
packages/shared Catálogo y cálculo de compatibilidad
```

## Rutas de la API

- `POST /api/auth/register` y `POST /api/auth/login`
- `GET /api/auth/me`
- `GET /api/jobs` y `GET /api/jobs/:id`
- `POST /api/jobs`, `PUT /api/jobs/:id`, `DELETE /api/jobs/:id`
- `POST /api/jobs/:id/apply`
- `GET /api/jobs/:id/candidates`
- `GET /api/candidate/me`, `PUT /api/candidate/me`, `GET /api/candidate/overview`
- `GET /api/company/overview`, `PUT /api/company/me`
- `GET /api/companies`
- `GET /api/health`
