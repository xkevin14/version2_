import { fees } from '../content'

export function Fees() {
  return (
    <section id="honorarios" className="solid fees" aria-labelledby="honorarios-titulo">
      <h2 id="honorarios-titulo" data-reveal>Honorarios profesionales</h2>
      <table>
        <thead>
          <tr><th scope="col">Servicio</th><th scope="col">Modalidad</th><th scope="col">Forma de pago</th><td></td></tr>
        </thead>
        <tbody>
          {fees.map((f) => (
            <tr key={f.work}>
              <th scope="row">{f.work}</th>
              <td data-label="Modalidad">{f.how}</td>
              <td data-label="Forma de pago">{f.when}</td>
              <td className="fee-extra">{f.extra}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  )
}
