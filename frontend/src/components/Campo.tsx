import type { InputHTMLAttributes } from 'react';

interface Props extends InputHTMLAttributes<HTMLInputElement> {
  etiqueta: string;
  error?: string;
}

// Campo de formulario con etiqueta y mensaje de validación
export function Campo({ etiqueta, error, id, ...resto }: Props) {
  const idCampo = id ?? resto.name;
  return (
    <div className="campo">
      <label htmlFor={idCampo}>{etiqueta}</label>
      <input id={idCampo} aria-invalid={Boolean(error)} aria-describedby={error ? `${idCampo}-error` : undefined} {...resto} />
      {error && <span id={`${idCampo}-error`} className="campo__error">{error}</span>}
    </div>
  );
}
