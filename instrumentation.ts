/*
 * Start serwera: sprawdzenie i uzupełnienie tłumaczeń strony (lib/i18n/startup.ts).
 * Import tylko w środowisku Node.
 */
export async function register() {
  if (process.env.NEXT_RUNTIME === 'nodejs') {
    const { translateOnStartup } = await import('./lib/i18n/startup')
    translateOnStartup()
  }
}
