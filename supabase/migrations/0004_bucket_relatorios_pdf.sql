-- O bucket "relatorios" só aceita PDF de até 20 MB (o HTML entra como link, não como arquivo).
update storage.buckets
   set file_size_limit = 20971520,
       allowed_mime_types = array['application/pdf']
 where id = 'relatorios';
