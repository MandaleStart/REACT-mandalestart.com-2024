# Backend en Ubuntu Server 26.04 LTS sobre Hyper-V

Este procedimiento publica solamente la API bajo `https://apisite.mandalestart.com`.
El frontend sigue desplegándose en Vercel. La API Node escucha en `127.0.0.1:4000`;
Nginx termina TLS y Webmin queda disponible solo desde la red privada.

Ubuntu Server 26.04 LTS fue publicado en abril de 2026 y es la versión elegida para
esta instalación. No usar Ubuntu 24.04 para esta guía.

## 1. Red de Hyper-V y DNS dinámico

1. Crear la VM con Ubuntu Server 26.04 LTS y asignarle recursos acordes al uso de
   PostgreSQL y Node.js.
2. Conectar su adaptador a un **External Virtual Switch** y reservar una IP privada
   fija para la VM en el router. La IP privada de la VM no es la IP pública del
   hogar.
3. En Spaceship, crear el registro `A` para `apisite.mandalestart.com`. Configurar
   un actualizador DDNS que mantenga ese registro apuntando a la IP pública vigente.
   Si se usa la API de Spaceship, crear credenciales desde API Manager y guardarlas
   fuera del repositorio con permisos mínimos. La API de Spaceship autentica con
   `X-Api-Key` y `X-Api-Secret`; nunca poner esos valores en el frontend, el workflow
   de GitHub ni un archivo versionado.
4. No publicar un registro `AAAA` hasta tener IPv6 entrante estable y el firewall
   IPv6 configurado de la misma forma.
5. Si el proveedor usa CGNAT o bloquea conexiones entrantes, el reenvío de puertos
   no funcionará. Confirmarlo antes de continuar; en ese caso se necesitará otra
   forma de entrada pública, como un túnel o un servidor relay.

## 2. Puertos y administración privada

Configurar el router para reenviar solamente TCP `443` a la IP privada de la VM.
El desafío DNS-01 de Let's Encrypt no necesita exponer el puerto `80`. No crear
reenvíos para `10000` (Webmin), `4000` (Node), `5432` (PostgreSQL) ni `22` (SSH).

En Ubuntu, habilitar UFW con reglas explícitas. Sustituir `LAN_CIDR` por la subred
real de la red privada antes de aplicar la regla de Webmin:

```sh
sudo ufw default deny incoming
sudo ufw default allow outgoing
sudo ufw allow from LAN_CIDR to any port 22 proto tcp
sudo ufw allow 443/tcp
sudo ufw allow from LAN_CIDR to any port 10000 proto tcp
sudo ufw enable
sudo ufw status verbose
```

Instalar Webmin solo después de asegurar SSH. Restringir su escucha y el firewall
al adaptador/red privada; verificar desde una red externa que el puerto `10000` no
responda. No configurar reglas de NAT ni publicación de Webmin en el router.

PostgreSQL debe escuchar solo en `localhost`. No abrir el puerto `5432` en UFW ni
en el router. La API también debe permanecer enlazada a `127.0.0.1:4000`; el
`server.js` del proyecto aplica ese enlace.

## 3. Sistema, base de datos y aplicación

1. Instalar las actualizaciones de Ubuntu y Node.js 22 LTS. Mantener el sistema
   operativo y las dependencias con actualizaciones de seguridad.
2. Instalar PostgreSQL desde los repositorios de Ubuntu, mantenerlo local y crear
   la base `mandalestart` y un usuario de aplicación sin privilegios de
   superusuario.
3. Crear el usuario de sistema `mandalestart` y desplegar el repositorio en
   `/opt/mandalestart`, propiedad de ese usuario. Instalar dependencias
   reproducibles:

   ```sh
   sudo -u mandalestart -H sh -c 'cd /opt/mandalestart/backend && npm ci --omit=dev'
   ```

4. Crear `/etc/mandalestart/backend.env` a partir de `backend/.env.example`.
   Establecer permisos `0600` y propietario `root`; completar como mínimo:
   `NODE_ENV=production`, `TRUST_PROXY_HOPS=1`, `HTTP_MODE=true`, los orígenes
   reales del frontend, `DATABASE_URL`, SMTP y el email de destino.
5. Si Firebase Admin llegara a ser necesario para funciones privadas futuras,
   guardar su cuenta de servicio fuera del repositorio, con permisos restringidos,
   y definir `FIREBASE_SERVICE_ACCOUNT_PATH` con una ruta absoluta. No se requiere
   publicar ni usar un panel de administración para servir las páginas públicas.
6. Ejecutar la creación/migración de la base como el usuario de servicio con la
   configuración de producción y verificar `/api/health` localmente antes de
   habilitar el acceso público:

   ```sh
   sudo -u mandalestart -H bash -c 'set -a; . /etc/mandalestart/backend.env; set +a; cd /opt/mandalestart/backend; npm run db:create; npm run db:migrate'
   ```
7. Instalar `backend/deploy/mandalestart-backend.service` como
   `/etc/systemd/system/mandalestart-backend.service`. Confirmar que las rutas
   indicadas (`WorkingDirectory`, `ExecStart` y el archivo de entorno) existen;
   luego habilitarlo:

   ```sh
   sudo systemctl daemon-reload
   sudo systemctl enable --now mandalestart-backend
   sudo systemctl status mandalestart-backend
   ```

## 4. DDNS y certificado DNS-01 con Let's Encrypt

El actualizador DDNS del repositorio consulta la IPv4 pública y solo actualiza el
registro `A` si cambió. Crear `/etc/mandalestart/spaceship-ddns.env`:

```ini
SPACESHIP_DOMAIN=mandalestart.com
SPACESHIP_RECORD_NAME=apisite
SPACESHIP_TTL=600
SPACESHIP_ROOT_DOMAIN=mandalestart.com
SPACESHIP_API_KEY=
SPACESHIP_API_SECRET=
```

Restringir el archivo a `root:mandalestart` con modo `0640`. Las credenciales se
crean en Spaceship API Manager y deben tener acceso DNS suficiente para ese
dominio. Instalar los archivos
`backend/deploy/mandalestart-ddns.service` y
`backend/deploy/mandalestart-ddns.timer` en `/etc/systemd/system/`, verificar sus
rutas y habilitar el timer:

```sh
sudo systemctl daemon-reload
sudo systemctl enable --now mandalestart-ddns.timer
sudo systemctl start mandalestart-ddns.service
sudo journalctl -u mandalestart-ddns.service
```

Para el certificado, usar `acme.sh` con su proveedor DNS `dns_spaceship`, que crea
y elimina los registros TXT del desafío DNS-01 mediante la API de Spaceship. La
renovación es automática y no depende de abrir el puerto 80. Instalar/configurar
`acme.sh` siguiendo su documentación oficial; mantener sus credenciales en la
configuración privada de la cuenta del sistema y establecer Let's Encrypt como
CA. Con `acme.sh` instalado como `root`, emitir el certificado leyendo la
configuración protegida de Spaceship:

```sh
sudo bash -c 'set -a; . /etc/mandalestart/spaceship-ddns.env; set +a; /root/.acme.sh/acme.sh --issue --dns dns_spaceship -d apisite.mandalestart.com --server letsencrypt --keylength ec-256'
```

Después de emitirlo, crear el directorio e instalar el certificado inicialmente
sin un comando de recarga (Nginx todavía no está iniciado):

```sh
sudo install -d -m 750 /etc/nginx/ssl
sudo /root/.acme.sh/acme.sh --install-cert -d apisite.mandalestart.com --ecc \
  --key-file /etc/nginx/ssl/mandalestart-api.key \
  --fullchain-file /etc/nginx/ssl/mandalestart-api.fullchain.pem
```

Copiar `backend/deploy/nginx/mandalestart-api.conf` a `sites-available`, habilitar
el sitio y validar con `nginx -t`. Iniciar Nginx y luego registrar el hook de
recarga para renovaciones:

```sh
sudo systemctl enable --now nginx
sudo /root/.acme.sh/acme.sh --install-cert -d apisite.mandalestart.com --ecc \
  --key-file /etc/nginx/ssl/mandalestart-api.key \
  --fullchain-file /etc/nginx/ssl/mandalestart-api.fullchain.pem \
  --reloadcmd "systemctl reload nginx"
```

La configuración termina TLS y reenvía a `http://127.0.0.1:4000`, nunca a una
dirección externa. Verificar desde fuera de la LAN que HTTPS funciona y que
`:10000`, `:4000` y `:5432` no son accesibles.

## 5. Vercel y comprobación

En Vercel, configurar **Root Directory** como `frontend`, framework Vite,
`npm ci` como instalación, `npm run build` como build y `dist` como salida.
Definir en el entorno **Production**:

- `VITE_API_BASE_URL=https://apisite.mandalestart.com`
- `VITE_SITE_URL=https://mandalestart.com`
- `VITE_INDEXABLE_SITE=true`

Configurar `VITE_SITE_URL` y `VITE_INDEXABLE_SITE=false` en previews para que las
deployments preliminares no se indexen. No guardar secretos del backend en Vercel:
las credenciales de Spaceship, PostgreSQL, SMTP y Firebase pertenecen a la VM.

Después del despliegue, probar el formulario de contacto, catálogo, planes
públicos, CORS desde el dominio final, certificado y renovación. El sitio muestra
contenido estático de respaldo si la API no está disponible, pero el formulario,
la configuración dinámica y los planes requieren que la API de la VM esté en
línea.
