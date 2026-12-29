import { situations } from '../content'
import { openFolder } from '../morph'
import { chooseMatter, folderStyle, serviceOf } from '../state'

export function Situations() {
  return (
    <section className="solid situations" aria-labelledby="situaciones">
      <h2 id="situaciones" data-reveal>Consultas frecuentes</h2>
      <p className="lead">Seleccione el asunto más cercano al suyo para ver la documentación requerida.</p>
      <ul>
        {situations.map((x) => {
          const s = serviceOf(x.matter)
          return (
            <li key={x.text}>
              <a href="#prepara" style={folderStyle(x.matter)} onClick={(e) => {
                const go = () => chooseMatter(x.matter, x.text)
                if (e.ctrlKey || e.metaKey || e.shiftKey) return go()
                e.preventDefault()
                openFolder(e.currentTarget, e.currentTarget.querySelector('.situation')!, go)
              }}>
                <span className="situation">{x.text}</span>
                <span className="situation-matter">{s.name}</span>
              </a>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
