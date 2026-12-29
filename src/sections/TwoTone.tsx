import { Fragment } from 'react'

/** Titular en dos tonos: cada línea es una frase completa. */
export const TwoTone = ({ lines }: { lines: readonly string[] }) => (
  <>
    {lines.map((line, i) => (
      <Fragment key={line}>
        {i > 0 && ' '}
        <span className={i ? 'tone' : 'first'}>{line}</span>
      </Fragment>
    ))}
  </>
)
