import type { ButtonHTMLAttributes, ReactNode } from 'react'

/** Full-width teal button: icon + bold label ("Start Training"). */
export default function PrimaryButton({ icon, children, className = '', ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { icon?: ReactNode; children: ReactNode }) {
  return (
    <button className={`btn-primary ${className}`} {...rest}>
      {icon}
      <span>{children}</span>
    </button>
  )
}
