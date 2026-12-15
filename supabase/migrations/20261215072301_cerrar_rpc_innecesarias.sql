-- ============================================================
-- Cierra permisos de funciones que los avisos de seguridad marcan y que nadie necesita.
-- No cambia lo que hace la app: el formulario, la página pública, el sitemap y el bot siguen igual.
--
-- Se quedan abiertas a propósito (todas exigen el secreto de Vault o solo leen lo público):
--   anon + authenticated: pagina_publica, enviar_solicitud_web (el servidor llama con la cookie
--     de quien visita; un entrenador con sesión también puede abrir una página o enviar el formulario).
--   anon: telegram_procesar, telegram_preparar_archivo, telegram_confirmar_foto (webhook con la
--     clave publicable y sin sesión), subida_telegram_valida (política fotos_telegram_subir, solo anon),
--     paginas_publicas (sitemap sin sesión).
-- ============================================================

-- La llama solo telegram_procesar, que es security definer y corre como postgres.
revoke execute on function public.vincular_telegram(text, text, bigint) from anon, authenticated;

-- El webhook usa la clave publicable sin sesión: siempre entra como anon, nunca como authenticated.
revoke execute on function public.telegram_procesar(text, jsonb) from authenticated;
revoke execute on function public.telegram_preparar_archivo(text, jsonb) from authenticated;
revoke execute on function public.telegram_confirmar_foto(text, text, boolean) from authenticated;

-- La política de storage que la usa (fotos_telegram_subir) es solo para anon.
revoke execute on function public.subida_telegram_valida(text) from authenticated;

-- El sitemap la llama sin sesión.
revoke execute on function public.paginas_publicas() from authenticated;
