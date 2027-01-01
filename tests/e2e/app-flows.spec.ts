import { expect, test } from '@playwright/test'
import { MOCK_CONSENT_REQUEST_ID, mockBackend } from './support/mockBackend.ts'

const pages = [
  { path: '/calendar', title: 'Agenda', view: 'Agenda' },
  { path: '/habits', title: 'Hábitos' },
  { path: '/notes', title: 'Notas' },
  { path: '/subjects', title: 'Asignaturas' },
  { path: '/personal-groups', title: 'Grupos personales' },
  { path: '/mcp/connections', title: 'Asistentes' },
  { path: '/devices', title: 'Dispositivos' },
  { path: '/canvas', title: 'Canvas' },
  {
    path: `/mcp/consent?request_id=${MOCK_CONSENT_REQUEST_ID}`,
    title: 'Claude quiere usar tu Karenda',
  },
]

for (const { path, title, view } of pages) {
  test(`${title} fits the screen and loads without errors`, async ({ page }) => {
    const errors: string[] = []
    page.on('pageerror', (error) => errors.push(error.message))
    await mockBackend(page)
    await page.goto(path)
    if (view) await page.getByRole('button', { name: view, exact: true }).click()

    await expect(page.getByRole('heading', { level: 1, name: title })).toBeVisible()
    await expect(page.getByText(/^Cargando/)).toHaveCount(0)

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    )
    expect(overflow).toBeLessThanOrEqual(0)
    expect(errors).toEqual([])
  })
}

test('switches between the four calendar views', async ({ page }) => {
  await mockBackend(page)
  await page.goto('/calendar')

  for (const view of ['Agenda', 'Mes', 'Semana', 'Día']) {
    const button = page.getByRole('button', { name: view, exact: true })
    await button.click()
    await expect(button).toHaveAttribute('aria-pressed', 'true')
  }
})

test.describe('in a timezone behind UTC', () => {
  test.use({ timezoneId: 'America/Santiago' })

  test('shows all-day events without an end on the first visible day', async ({ page }) => {
    await mockBackend(page)
    await page.goto('/calendar')

    // Leaving the period first proves that the event comes from its own query.
    for (const { view, steps, title } of [
      { view: 'Semana', steps: 1, title: 'Informe de laboratorio 3' },
      { view: 'Día', steps: 4, title: 'Cumpleaños de la abuela' },
    ]) {
      await page.getByRole('button', { name: view, exact: true }).click()
      for (let step = 0; step < steps; step += 1) {
        await page.getByRole('button', { name: `${view} siguiente` }).click()
      }
      await expect(page.getByText(title)).toHaveCount(0)

      await page.getByRole('button', { name: `${view} anterior` }).click()
      await expect(page.getByText(title).first()).toBeVisible()
    }
  })
})

test('creates an event, completes it from the agenda and deletes it', async ({ page }) => {
  await mockBackend(page)
  await page.goto('/calendar')
  await page.getByRole('button', { name: 'Agenda', exact: true }).click()

  await page.getByRole('button', { name: 'Nuevo evento' }).click()
  await page.getByRole('button', { name: 'Personal', exact: true }).click()
  await page.getByLabel(/^Título/).fill('Renovar pasaporte')
  await page.getByLabel(/^Hora de inicio/).fill('18:00')
  await page.getByRole('button', { name: 'Guardar evento' }).click()

  await page.getByRole('button', { name: 'Marcar Renovar pasaporte como completado' }).click()
  await expect(
    page.getByRole('button', { name: 'Marcar Renovar pasaporte como pendiente' }),
  ).toBeVisible()

  await page.getByRole('button', { name: 'Abrir Renovar pasaporte' }).click()
  await page.getByRole('button', { name: 'Eliminar evento' }).click()
  await page
    .getByRole('alertdialog')
    .getByRole('button', { name: 'Eliminar evento' })
    .click()
  await expect(page.getByRole('button', { name: 'Abrir Renovar pasaporte' })).toHaveCount(0)
})

test('registers and undoes a habit', async ({ page }) => {
  await mockBackend(page)
  await page.goto('/habits')

  await page.getByRole('button', { name: 'Completar Entrenar' }).click()
  await page.getByRole('button', { name: 'Quitar el registro de Entrenar' }).click()
  await expect(page.getByRole('button', { name: 'Completar Entrenar' })).toBeVisible()
})

test('writes a note from the notes page', async ({ page }) => {
  await mockBackend(page)
  await page.goto('/notes')

  await page.getByRole('button', { name: 'Nueva nota' }).click()
  await page.getByLabel('Asignatura o grupo').selectOption({ label: 'Cálculo II' })
  await page.getByLabel('Título').fill('Series de potencias')
  await page.getByLabel('Contenido').fill('Radio de convergencia.')
  await page.getByRole('button', { name: 'Guardar nota' }).click()

  await expect(page.getByText('Nota guardada.')).toBeVisible()
  await expect(
    page.getByRole('heading', { level: 2, name: 'Series de potencias' }),
  ).toBeVisible()
})
