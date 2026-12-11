import './privacy.css';
import { useContact } from '../../config/useContact';
import { mailtoUrl } from '../../config/site';

const Privacy = () => {
  const contact = useContact();
  const emailUrl = mailtoUrl(contact);

  return (
    <main className="privacy-page">
      <h1>Política de privacidad</h1>

      <section className="privacy-section about-panel">
        <h2>Quién es responsable</h2>
        <p>Nicolás Jorge, MandaleStart.</p>
      </section>

      <section className="privacy-section about-panel">
        <h2>Contacto</h2>
        <p>
          <a href={emailUrl}>{contact.email}</a>
        </p>
      </section>

      <section className="privacy-section about-panel">
        <h2>Formulario de contacto</h2>
        <p>
          Si enviás una consulta, el sitio transmite tu nombre, email, servicio de interés y mensaje
          al servidor para validar y filtrar spam, y luego enviarlo a mi casilla mediante el
          proveedor de correo configurado. No se guarda el mensaje en la base de datos del sitio.
          También podés contactarme directamente por email; en ese caso, tu consulta se procesa a
          través de tu proveedor de correo y el mío.
        </p>
        <p>
          La consulta se conserva en las casillas de correo solo durante el tiempo necesario para
          responder y dar seguimiento. Si no se inicia un trabajo, se elimina una vez cerrada la
          consulta, salvo que exista una obligación legal de conservarla.
        </p>
      </section>

      <section className="privacy-section about-panel">
        <h2>Medición del sitio</h2>
        <p>
          Uso Vercel Speed Insights para medir el rendimiento técnico. La medición es provista por
          Vercel y puede procesar datos técnicos de navegación según sus políticas de privacidad.
          Revisá la información del proveedor para conocer los datos exactos y sus plazos de
          conservación.
        </p>
      </section>

      <section className="privacy-section about-panel">
        <h2>Enlaces para compartir</h2>
        <p>
          Los botones de Facebook, LinkedIn y WhatsApp son enlaces comunes: no cargan sus scripts ni
          les envían datos hasta que hacés clic.
        </p>
      </section>

      <section className="privacy-section about-panel">
        <h2>Tus derechos</h2>
        <p>
          Podés pedirme acceso, rectificación o eliminación de tus datos escribiendo a{' '}
          <a href={emailUrl}>{contact.email}</a>. Te responderé dentro de los plazos aplicables.
        </p>
      </section>

      <section className="privacy-section about-panel">
        <h2>Última actualización</h2>
        <p>9 de noviembre de 2026</p>
      </section>
    </main>
  );
};

export default Privacy;
