-- merge_user_accounts.sql
-- Mescla todos os dados de source_user_id para target_user_id.
-- Uso: SELECT merge_user_accounts('id_antigo', 'id_novo');

CREATE OR REPLACE FUNCTION merge_user_accounts(
  source_user_id UUID,
  target_user_id UUID
) RETURNS TEXT LANGUAGE plpgsql SECURITY DEFINER AS $$
DECLARE
  table_name TEXT;
  affected_rows INT;
  total_rows INT := 0;
BEGIN
  -- notes
  UPDATE notes SET user_id = target_user_id WHERE user_id = source_user_id;
  GET DIAGNOSTICS affected_rows = ROW_COUNT;
  total_rows := total_rows + affected_rows;

  -- routines
  UPDATE routines SET user_id = target_user_id WHERE user_id = source_user_id;
  GET DIAGNOSTICS affected_rows = ROW_COUNT;
  total_rows := total_rows + affected_rows;

  -- backlog
  UPDATE backlog SET user_id = target_user_id WHERE user_id = source_user_id;
  GET DIAGNOSTICS affected_rows = ROW_COUNT;
  total_rows := total_rows + affected_rows;

  -- pages
  UPDATE pages SET user_id = target_user_id WHERE user_id = source_user_id;
  GET DIAGNOSTICS affected_rows = ROW_COUNT;
  total_rows := total_rows + affected_rows;

  -- welcome_onboarding (pode dar conflito na PK (user_id, device_type))
  INSERT INTO welcome_onboarding (user_id, device_type, first_seen_date, first_seen_at, welcome_inserted_at, welcome_version)
  SELECT target_user_id, device_type, first_seen_date, first_seen_at, welcome_inserted_at, welcome_version
  FROM welcome_onboarding
  WHERE user_id = source_user_id
  ON CONFLICT (user_id, device_type) DO NOTHING;
  DELETE FROM welcome_onboarding WHERE user_id = source_user_id;

  -- Remove o profile antigo se existir
  DELETE FROM profiles WHERE id = source_user_id;

  RETURN format('Merge concluído: %s registros migrados para %s', total_rows, target_user_id);
END;
$$;
