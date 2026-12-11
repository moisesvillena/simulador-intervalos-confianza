/**
 * Configuración del Simulador de Intervalos de Confianza
 * ------------------------------------------------------
 * Para activar el MODO SEGURO (respuestas 100% ocultas del navegador / F12,
 * guardado automático en Google Sheets y envío de informe PDF en LaTeX al docente):
 *
 * 1. Despliega backend/google-apps-script/Code.gs en https://script.google.com
 *    como Aplicación web ("Ejecutar como: Yo", "Quién tiene acceso: Cualquier persona").
 * 2. Pega la URL terminada en /exec en `backendUrl` abajo.
 */
window.SIMULADOR_CONFIG = {
  // Correo institucional del docente que recibe el informe PDF en LaTeX
  docenteEmail: 'mvillenam@udr.edu.ec',

  // Subtítulo institucional
  institucion: 'Estadística Inferencial · Estimación por Intervalos de Confianza',

  // Tipo de backend: 'apps_script' | 'supabase'
  backendType: 'apps_script',

  // URL del servidor seguro (Google Apps Script Web App o Supabase Edge Function)
  backendUrl: '',

  // Solo necesario si backendType === 'supabase'
  supabaseAnonKey: '',

  // Respaldo FormSubmit (solo en modo vista previa si backendUrl está vacío)
  formSubmitEndpoint: 'https://formsubmit.co/ajax/mvillenam@udr.edu.ec',

  // Parámetros del examen final
  examQuestionCount: 10,
  examDurationMinutes: 30,
  passingScorePercent: 60
};
