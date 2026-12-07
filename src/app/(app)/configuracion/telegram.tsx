import { Send, Unplug } from "lucide-react";
import { BotonAccion } from "@/components/ui/boton-accion";
import { CabeceraTarjeta, Tarjeta } from "@/components/ui/tarjeta";
import { fechaCorta } from "@/lib/formato";
import { desconectarTelegram, probarTelegram } from "./acciones";
import { DatoConexion, EstadoConexion, FaltaConfigurar, ListaNumerada } from "./estado-conexion";
import { ConectarTelegram } from "./telegram-conectar";

/** Órdenes que entiende el bot, como se escriben en el chat. */
const ORDENES = ["/hoy", "/semana", "/alumno Ana", "/peso Ana 64,5", "/nota Ana: …"];

/** Avisos en Telegram: solicitudes nuevas de la página, las citas del día y cada cita 1 h antes. */
export function TarjetaTelegram({ vinculadoEn, configurado }: { vinculadoEn: string | null; configurado: boolean }) {
  return (
    <Tarjeta className="overflow-hidden">
      <section aria-labelledby="titulo-telegram">
        <CabeceraTarjeta id="titulo-telegram" titulo="Avisos en Telegram" accion={<EstadoConexion conectado={Boolean(vinculadoEn)} />} />
        <div className="space-y-4 p-5">
          {vinculadoEn ? (
            <DatoConexion etiqueta="Chat" valor="Tu Telegram" desde={fechaCorta(vinculadoEn)} />
          ) : (
            <p className="text-sm text-grafito">Recibe en tu celular, por Telegram:</p>
          )}
          <ListaNumerada>
            {[
              "Cada solicitud nueva de tu página, con botones para aceptarla o descartarla.",
              "Tus citas del día cada mañana, con lo que conviene revisar, y un resumen el domingo.",
              "Cada cita 1 hora antes (confirmar o cancelar) y al terminar (¿se hizo?).",
            ]}
          </ListaNumerada>
          <div>
            <p className="etiqueta">También le puedes escribir</p>
            <ul aria-label="Órdenes del bot" className="mt-2 flex flex-wrap gap-1.5">
              {ORDENES.map((o) => (
                <li key={o}>
                  <code className="inline-flex h-7 items-center rounded-[var(--radius-chip)] bg-hueso px-2 font-mono text-xs text-grafito">{o}</code>
                </li>
              ))}
            </ul>
          </div>
          {vinculadoEn ? (
            <div className="flex flex-wrap gap-2 border-t border-linea pt-4">
              <BotonAccion accion={probarTelegram} textoPendiente="Enviando…">
                <Send aria-hidden className="size-4" /> Enviar prueba
              </BotonAccion>
              <BotonAccion
                accion={desconectarTelegram}
                textoPendiente="Desconectando…"
                confirmacion={{
                  titulo: "¿Desconectar Telegram?",
                  texto: "Dejarás de recibir avisos de solicitudes y citas en Telegram. Puedes volver a conectarlo cuando quieras.",
                  textoConfirmar: "Desconectar",
                }}
              >
                <Unplug aria-hidden className="size-4" /> Desconectar
              </BotonAccion>
            </div>
          ) : configurado ? (
            <ConectarTelegram />
          ) : (
            <FaltaConfigurar texto="Falta configurar el bot en el servidor:" variables={["TELEGRAM_BOT_USUARIO", "TELEGRAM_WEBHOOK_SECRETO"]} />
          )}
        </div>
      </section>
    </Tarjeta>
  );
}
