import { career, person, stops } from '../content'
import { TwoTone } from './TwoTone'

/** Trayectoria: la columna se levanta por tramos y cada tramo terminado enciende su etapa (`src/scene/Notes.tsx`). */
export function Career() {
  return (
    <section id="trayectoria" className="track career" data-stop="7" aria-labelledby="trayectoria-titulo" style={{ '--bg': stops[7].bg, '--accent': stops[7].accent } as React.CSSProperties}>
      <div className="sticky career-view" data-fade>
        <h2 id="trayectoria-titulo" className="title" data-reveal><TwoTone lines={['Trayectoria', 'profesional']} /></h2>
        <ol className="notes stages" aria-label="Etapas">
          {career.map((c, i) => <li key={c.name} id={`etapa-${i}`}><span>{c.name}</span><p>{c.text}</p></li>)}
        </ol>
        <div className="career-copy">
          <img src="/person/escena.webp" alt={person.desk} width={1882} height={1058} loading="lazy" />
          <div>
            <p>Carlos Alfredo Arismendi ejerce la abogacía desde hace quince años, con práctica en derecho inmobiliario, contractual, laboral y de familia y sucesiones.</p>
            <p>Atiende personalmente cada asunto, desde la primera consulta hasta su resolución. Prioriza el acuerdo cuando protege los intereses de su cliente y asume la representación judicial cuando es necesaria.</p>
            <p>Asesora a personas, familias y empresas, en su despacho y por videollamada.</p>
          </div>
        </div>
      </div>
    </section>
  )
}
