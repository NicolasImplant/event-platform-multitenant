import type { Meta, StoryObj } from '@storybook/react'
import { Button } from './Button'

const meta = {
  title: 'UI/Button',
  component: Button,
  parameters: { layout: 'centered' },
  tags: ['autodocs'],
  argTypes: {
    variant: {
      control: 'select',
      options: ['primary', 'secondary', 'danger', 'ghost'],
    },
    size: {
      control: 'select',
      options: ['sm', 'md', 'lg'],
    },
    loading: { control: 'boolean' },
    disabled: { control: 'boolean' },
  },
} satisfies Meta<typeof Button>

export default meta
type Story = StoryObj<typeof meta>

export const Primary: Story = {
  args: { children: 'Botón primario', variant: 'primary' },
}

export const Secondary: Story = {
  args: { children: 'Botón secundario', variant: 'secondary' },
}

export const Danger: Story = {
  args: { children: 'Eliminar', variant: 'danger' },
}

export const Ghost: Story = {
  args: { children: 'Acción secundaria', variant: 'ghost' },
}

export const Loading: Story = {
  args: { children: 'Guardando...', loading: true },
}

export const Disabled: Story = {
  args: { children: 'No disponible', disabled: true },
}

export const SmallSize: Story = {
  args: { children: 'Pequeño', size: 'sm' },
}

export const LargeSize: Story = {
  args: { children: 'Grande', size: 'lg' },
}
