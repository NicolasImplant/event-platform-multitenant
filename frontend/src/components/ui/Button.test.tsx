import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { Button } from './Button'

describe('Button', () => {
  it('renderiza el texto de los hijos', () => {
    render(<Button>Hacer clic</Button>)
    expect(screen.getByRole('button', { name: /hacer clic/i })).toBeInTheDocument()
  })

  it('llama a onClick al hacer clic', async () => {
    const user = userEvent.setup()
    const onClick = vi.fn()
    render(<Button onClick={onClick}>Clic</Button>)
    await user.click(screen.getByRole('button'))
    expect(onClick).toHaveBeenCalledOnce()
  })

  it('no llama a onClick cuando está disabled', async () => {
    const user = userEvent.setup()
    const onClick = vi.fn()
    render(<Button onClick={onClick} disabled>Clic</Button>)
    await user.click(screen.getByRole('button'))
    expect(onClick).not.toHaveBeenCalled()
  })

  it('muestra aria-busy=true y está deshabilitado en estado loading', () => {
    render(<Button loading>Cargando</Button>)
    const button = screen.getByRole('button')
    expect(button).toHaveAttribute('aria-busy', 'true')
    expect(button).toBeDisabled()
  })

  it('aplica la clase de variante correcta', () => {
    render(<Button variant="danger">Eliminar</Button>)
    const button = screen.getByRole('button')
    expect(button.className).toContain('bg-red-600')
  })

  it('es accesible: tiene role=button implícito', () => {
    render(<Button>Acción</Button>)
    expect(screen.getByRole('button')).toBeInTheDocument()
  })
})
