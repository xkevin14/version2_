import { services, stops } from '../content'
import { choose, chooseMatter, folderStyle, serviceOf, useChoices } from '../state'
import { Button, Slider } from './Button'

export function Prepare() {
  const { matter, situation, papers } = useChoices()
  const list = serviceOf(matter).papers
  const toggle = (p: string) => choose({ papers: papers.includes(p) ? papers.filter((x) => x !== p) : [...papers, p] })
  return (
    <section id="prepara" className="track prepare" data-stop="6" aria-labelledby="prepara-titulo" style={{ '--bg': stops[6].bg, '--accent': stops[6].accent } as React.CSSProperties}>
      <div className="sticky prepare-view" data-fade>
        <h2 id="prepara-titulo" className="title" data-reveal>Documentación requerida</h2>
        <div className="pad">
          <fieldset className="tabs">
            <legend className="hidden">Área del asunto</legend>
            <Slider at={services.findIndex((s) => s.id === matter)} className="tab-front" style={folderStyle(matter)} />
            {services.map((s) => (
              <label key={s.id} style={folderStyle(s.id)}>
                <input type="radio" name="asunto" checked={matter === s.id} onChange={() => chooseMatter(s.id)} />
                <span>{s.short}</span>
              </label>
            ))}
          </fieldset>
          <div className="pad-sheet">
            {situation && <p className="pad-situation">{situation}</p>}
            <fieldset>
              <legend className="hidden">Marque los documentos disponibles</legend>
              {list.map((p) => (
                <label key={p}>
                  <input type="checkbox" checked={papers.includes(p)} onChange={() => toggle(p)} />
                  <svg viewBox="0 0 32 32" aria-hidden="true"><rect x="5" y="7" width="20" height="20" rx="2" /><path d="M8 16.5c2.6 2 4.300 4.600 5.600 7.300C17 15.500 21.500 8.500 29.500 3" pathLength="1" /></svg>
                  {p}
                </label>
              ))}
            </fieldset>
            <div className="pad-foot">
              <p role="status">{papers.length === list.length ? 'Documentación completa.' : papers.length ? `${papers.length} de ${list.length} documentos disponibles.` : 'Marque los documentos disponibles.'}</p>
              <Button small href="#contacto">Solicitar consulta</Button>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
