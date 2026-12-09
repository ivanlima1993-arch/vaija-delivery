CREATE OR REPLACE FUNCTION public.resolve_login_email(p_identifier text)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
  v_digits text;
  v_email text;
BEGIN
  v_digits := regexp_replace(COALESCE(p_identifier, ''), '\D', '', 'g');

  IF length(v_digits) < 10 THEN
    RETURN NULL;
  END IF;

  IF left(v_digits, 2) = '55' AND length(v_digits) >= 12 THEN
    v_digits := substring(v_digits FROM 3);
  END IF;

  IF length(v_digits) = 10 THEN
    v_digits := substring(v_digits FROM 1 FOR 2) || '9' ||
                substring(v_digits FROM 3);
  END IF;

  SELECT u.email
  INTO v_email
  FROM auth.users u
  JOIN public.profiles p ON p.user_id = u.id
  WHERE (
    CASE
      WHEN length(regexp_replace(COALESCE(p.phone, ''), '\D', '', 'g')) >= 12
           AND left(regexp_replace(COALESCE(p.phone, ''), '\D', '', 'g'), 2) = '55'
        THEN substring(regexp_replace(COALESCE(p.phone, ''), '\D', '', 'g') FROM 3)
      ELSE regexp_replace(COALESCE(p.phone, ''), '\D', '', 'g')
    END
  ) = v_digits
  OR (
    length(
      CASE
        WHEN length(regexp_replace(COALESCE(p.phone, ''), '\D', '', 'g')) >= 12
             AND left(regexp_replace(COALESCE(p.phone, ''), '\D', '', 'g'), 2) = '55'
          THEN substring(regexp_replace(COALESCE(p.phone, ''), '\D', '', 'g') FROM 3)
        ELSE regexp_replace(COALESCE(p.phone, ''), '\D', '', 'g')
      END
    ) = 10
    AND (
      substring(
        CASE
          WHEN length(regexp_replace(COALESCE(p.phone, ''), '\D', '', 'g')) >= 12
               AND left(regexp_replace(COALESCE(p.phone, ''), '\D', '', 'g'), 2) = '55'
            THEN substring(regexp_replace(COALESCE(p.phone, ''), '\D', '', 'g') FROM 3)
          ELSE regexp_replace(COALESCE(p.phone, ''), '\D', '', 'g')
        END
        FROM 1 FOR 2
      ) || '9' ||
      substring(
        CASE
          WHEN length(regexp_replace(COALESCE(p.phone, ''), '\D', '', 'g')) >= 12
               AND left(regexp_replace(COALESCE(p.phone, ''), '\D', '', 'g'), 2) = '55'
            THEN substring(regexp_replace(COALESCE(p.phone, ''), '\D', '', 'g') FROM 3)
          ELSE regexp_replace(COALESCE(p.phone, ''), '\D', '', 'g')
        END
        FROM 3
      ) = v_digits
    )
  )
  LIMIT 1;

  IF v_email IS NULL THEN
    SELECT u.email
    INTO v_email
    FROM auth.users u
    JOIN public.establishments e ON e.owner_id = u.id
    WHERE (
      CASE
        WHEN length(regexp_replace(COALESCE(e.phone, ''), '\D', '', 'g')) >= 12
             AND left(regexp_replace(COALESCE(e.phone, ''), '\D', '', 'g'), 2) = '55'
          THEN substring(regexp_replace(COALESCE(e.phone, ''), '\D', '', 'g') FROM 3)
        ELSE regexp_replace(COALESCE(e.phone, ''), '\D', '', 'g')
      END
    ) = v_digits
    OR (
      length(
        CASE
          WHEN length(regexp_replace(COALESCE(e.phone, ''), '\D', '', 'g')) >= 12
               AND left(regexp_replace(COALESCE(e.phone, ''), '\D', '', 'g'), 2) = '55'
            THEN substring(regexp_replace(COALESCE(e.phone, ''), '\D', '', 'g') FROM 3)
          ELSE regexp_replace(COALESCE(e.phone, ''), '\D', '', 'g')
        END
      ) = 10
      AND (
        substring(
          CASE
            WHEN length(regexp_replace(COALESCE(e.phone, ''), '\D', '', 'g')) >= 12
                 AND left(regexp_replace(COALESCE(e.phone, ''), '\D', '', 'g'), 2) = '55'
              THEN substring(regexp_replace(COALESCE(e.phone, ''), '\D', '', 'g') FROM 3)
            ELSE regexp_replace(COALESCE(e.phone, ''), '\D', '', 'g')
          END
          FROM 1 FOR 2
        ) || '9' ||
        substring(
          CASE
            WHEN length(regexp_replace(COALESCE(e.phone, ''), '\D', '', 'g')) >= 12
                 AND left(regexp_replace(COALESCE(e.phone, ''), '\D', '', 'g'), 2) = '55'
              THEN substring(regexp_replace(COALESCE(e.phone, ''), '\D', '', 'g') FROM 3)
            ELSE regexp_replace(COALESCE(e.phone, ''), '\D', '', 'g')
          END
          FROM 3
        ) = v_digits
      )
    )
    LIMIT 1;
  END IF;

  RETURN v_email;
END;
$$;

REVOKE ALL ON FUNCTION public.resolve_login_email(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.resolve_login_email(text) TO service_role;
