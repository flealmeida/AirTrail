# AirTrail — ativação do Supabase

1. No projeto bcilhozpzuyrvuahdilr, abrir SQL Editor → New query.
2. Colar e executar **setup.sql**. Cria a tabela, aplica RLS e importa os 145 voos. Repetir não substitui registos existentes.
3. Executar **verify-permissions.sql**. Os testes não guardam alterações (ROLLBACK).
4. Authentication → Sign In / Providers: desativar novos registos (Allow new users to sign up) e anonymous sign-ins. Manter Email ativo. A conta autorizada já foi criada.
5. Abrir a App por HTTP/HTTPS, entrar na tab Gerir voos com o email e a palavra-passe dessa conta. Não usar a palavra-passe do painel Supabase.
6. Confirmar adicionar/editar na conta autorizada e consultar os dados noutro dispositivo sem login.

UID autorizado: f6b50ef8-ae81-4d9d-a9a3-516dedb4256f. A publishable key pode estar no HTML/JS; nunca colocar service_role, secret key ou palavras-passe no repositório.

Os dados da tabela são públicos, incluindo horários e preços. Só o UID autorizado pode inserir ou editar. A app não oferece eliminação. As sessões são geridas pelo SDK Supabase; usar Sair em dispositivos partilhados.

Se o Supabase não responder, a página mostra uma mensagem e a última versão disponível (a cópia JSON embutida no primeiro carregamento), sem permitir edição. A cópia publicada não é automaticamente atualizada por cada gravação. Exportar JSON permite guardar um backup atual; recarregar a página ou regressar à janela do dashboard procura alterações de outros dispositivos.

Preços noutras moedas exigem um equivalente em EUR explícito: não há consulta automática de câmbios. Horários usam os offsets UTC introduzidos para a data da viagem. Cidades desconhecidas não têm coordenadas automáticas para o mapa.
