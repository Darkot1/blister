/*
  Preferencias que se aplican en <head>, antes de pintar, para que no parpadeen al recargar.
  Va en un módulo sin "use client": si el texto del script saliera de un componente de cliente,
  en el servidor sería una referencia de cliente y no el script.
*/
import { ACENTOS, ACENTO_PREDETERMINADO } from "@/lib/acentos";

export const CLAVE_TEMA = "tema";
export const CLAVE_MENU = "menu";
/**
 * Copia local del color de señal de la cuenta (ver selector-acento.tsx): lo pinta al instante al recargar.
 * La cuenta manda: al entrar a la app se corrige si en otro dispositivo se eligió otro.
 */
export const CLAVE_ACENTO = "acento";
/** Aviso de cookies ya visto (ver aviso-cookies.tsx). */
export const CLAVE_AVISO_COOKIES = "aviso-cookies";

const ALTERNATIVOS = JSON.stringify(ACENTOS.map((a) => a.valor).filter((v) => v !== ACENTO_PREDETERMINADO));

export const SCRIPT_INICIAL = `try{var t=localStorage.getItem("${CLAVE_TEMA}");if(t==="claro"||t==="sistema")document.documentElement.dataset.tema=t;var a=localStorage.getItem("${CLAVE_ACENTO}");if(${ALTERNATIVOS}.indexOf(a)>-1)document.documentElement.dataset.acento=a;if(localStorage.getItem("${CLAVE_MENU}")==="plegado")document.documentElement.dataset.menu="plegado"}catch(e){}`;
