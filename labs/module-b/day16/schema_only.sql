--
-- PostgreSQL database dump
--

\restrict 1CzfZmYrG9JRr2gSkxUhxPwCoCdUHdiS8FsZmUSbXJCSLADATl7ufuobJD3J2LX

-- Dumped from database version 18.6
-- Dumped by pg_dump version 18.6

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET transaction_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- Name: child_cascade; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.child_cascade (
    id bigint NOT NULL,
    parent_id bigint
);


ALTER TABLE public.child_cascade OWNER TO postgres;

--
-- Name: child_cascade_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

ALTER TABLE public.child_cascade ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.child_cascade_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: child_restrict; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.child_restrict (
    id bigint NOT NULL,
    parent_id bigint
);


ALTER TABLE public.child_restrict OWNER TO postgres;

--
-- Name: child_restrict_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

ALTER TABLE public.child_restrict ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.child_restrict_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: exp_account; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.exp_account (
    id integer NOT NULL,
    balance numeric(10,2) NOT NULL,
    version integer DEFAULT 1 NOT NULL,
    note text,
    CONSTRAINT exp_account_balance_check CHECK ((balance >= (0)::numeric))
);


ALTER TABLE public.exp_account OWNER TO postgres;

--
-- Name: exp_favorite; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.exp_favorite (
    user_id integer NOT NULL,
    resource_id integer NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


ALTER TABLE public.exp_favorite OWNER TO postgres;

--
-- Name: exp_res; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.exp_res (
    id integer NOT NULL,
    favorite_count integer DEFAULT 0 NOT NULL
);


ALTER TABLE public.exp_res OWNER TO postgres;

--
-- Name: fav; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.fav (
    user_id integer NOT NULL,
    res_id integer NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


ALTER TABLE public.fav OWNER TO postgres;

--
-- Name: null_demo; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.null_demo (
    id integer,
    note text,
    score integer
);


ALTER TABLE public.null_demo OWNER TO postgres;

--
-- Name: parent; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.parent (
    id bigint NOT NULL
);


ALTER TABLE public.parent OWNER TO postgres;

--
-- Name: parent_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

ALTER TABLE public.parent ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.parent_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: resource_bad; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.resource_bad (
    id bigint NOT NULL,
    title text NOT NULL,
    tag_ids text
);


ALTER TABLE public.resource_bad OWNER TO postgres;

--
-- Name: resource_bad_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

ALTER TABLE public.resource_bad ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.resource_bad_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: salary; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.salary (
    name text NOT NULL,
    amount numeric(10,2)
);


ALTER TABLE public.salary OWNER TO postgres;

--
-- Name: schema_migrations; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.schema_migrations (
    version bigint NOT NULL,
    name text NOT NULL,
    applied_at timestamp with time zone DEFAULT now() NOT NULL
);


ALTER TABLE public.schema_migrations OWNER TO postgres;

--
-- Name: t_a; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.t_a (
    id integer NOT NULL
);


ALTER TABLE public.t_a OWNER TO postgres;

--
-- Name: t_ab; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.t_ab (
    a integer,
    b integer,
    payload text
);


ALTER TABLE public.t_ab OWNER TO postgres;

--
-- Name: t_b; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.t_b (
    id integer
);


ALTER TABLE public.t_b OWNER TO postgres;

--
-- Name: t_bm; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.t_bm (
    id integer NOT NULL,
    val integer,
    payload text
);


ALTER TABLE public.t_bm OWNER TO postgres;

--
-- Name: t_order; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.t_order (
    id integer NOT NULL,
    user_id integer,
    amount integer
);


ALTER TABLE public.t_order OWNER TO postgres;

--
-- Name: t_post; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.t_post (
    user_id integer,
    created_at timestamp with time zone,
    payload text
);


ALTER TABLE public.t_post OWNER TO postgres;

--
-- Name: t_score; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.t_score (
    name text,
    subject text,
    score integer
);


ALTER TABLE public.t_score OWNER TO postgres;

--
-- Name: t_user; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.t_user (
    id integer NOT NULL,
    name text
);


ALTER TABLE public.t_user OWNER TO postgres;

--
-- Name: todo; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.todo (
    id integer NOT NULL,
    title text NOT NULL,
    done boolean DEFAULT false
);


ALTER TABLE public.todo OWNER TO postgres;

--
-- Name: todo_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.todo_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.todo_id_seq OWNER TO postgres;

--
-- Name: todo_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.todo_id_seq OWNED BY public.todo.id;


--
-- Name: tz_demo; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.tz_demo (
    a timestamp without time zone,
    b timestamp with time zone
);


ALTER TABLE public.tz_demo OWNER TO postgres;

--
-- Name: uniq_null; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.uniq_null (
    id bigint NOT NULL,
    email text
);


ALTER TABLE public.uniq_null OWNER TO postgres;

--
-- Name: uniq_null_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

ALTER TABLE public.uniq_null ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.uniq_null_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: vote; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.vote (
    item_id integer NOT NULL,
    count integer DEFAULT 0 NOT NULL
);


ALTER TABLE public.vote OWNER TO postgres;

--
-- Name: todo id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.todo ALTER COLUMN id SET DEFAULT nextval('public.todo_id_seq'::regclass);


--
-- Name: child_cascade child_cascade_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.child_cascade
    ADD CONSTRAINT child_cascade_pkey PRIMARY KEY (id);


--
-- Name: child_restrict child_restrict_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.child_restrict
    ADD CONSTRAINT child_restrict_pkey PRIMARY KEY (id);


--
-- Name: exp_account exp_account_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.exp_account
    ADD CONSTRAINT exp_account_pkey PRIMARY KEY (id);


--
-- Name: exp_favorite exp_favorite_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.exp_favorite
    ADD CONSTRAINT exp_favorite_pkey PRIMARY KEY (user_id, resource_id);


--
-- Name: exp_res exp_res_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.exp_res
    ADD CONSTRAINT exp_res_pkey PRIMARY KEY (id);


--
-- Name: fav fav_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.fav
    ADD CONSTRAINT fav_pkey PRIMARY KEY (user_id, res_id);


--
-- Name: parent parent_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.parent
    ADD CONSTRAINT parent_pkey PRIMARY KEY (id);


--
-- Name: resource_bad resource_bad_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.resource_bad
    ADD CONSTRAINT resource_bad_pkey PRIMARY KEY (id);


--
-- Name: salary salary_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.salary
    ADD CONSTRAINT salary_pkey PRIMARY KEY (name);


--
-- Name: schema_migrations schema_migrations_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.schema_migrations
    ADD CONSTRAINT schema_migrations_pkey PRIMARY KEY (version);


--
-- Name: t_a t_a_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.t_a
    ADD CONSTRAINT t_a_pkey PRIMARY KEY (id);


--
-- Name: t_bm t_bm_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.t_bm
    ADD CONSTRAINT t_bm_pkey PRIMARY KEY (id);


--
-- Name: t_order t_order_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.t_order
    ADD CONSTRAINT t_order_pkey PRIMARY KEY (id);


--
-- Name: t_user t_user_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.t_user
    ADD CONSTRAINT t_user_pkey PRIMARY KEY (id);


--
-- Name: todo todo_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.todo
    ADD CONSTRAINT todo_pkey PRIMARY KEY (id);


--
-- Name: uniq_null uniq_null_email_key; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.uniq_null
    ADD CONSTRAINT uniq_null_email_key UNIQUE (email);


--
-- Name: uniq_null uniq_null_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.uniq_null
    ADD CONSTRAINT uniq_null_pkey PRIMARY KEY (id);


--
-- Name: vote vote_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.vote
    ADD CONSTRAINT vote_pkey PRIMARY KEY (item_id);


--
-- Name: exp_account_note_partial_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX exp_account_note_partial_idx ON public.exp_account USING btree (note) WHERE (balance > (0)::numeric);


--
-- Name: t_ab_ab_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX t_ab_ab_idx ON public.t_ab USING btree (a, b);


--
-- Name: t_bm_val_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX t_bm_val_idx ON public.t_bm USING btree (val);


--
-- Name: t_post_user_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX t_post_user_idx ON public.t_post USING btree (user_id);


--
-- Name: t_post_user_time_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX t_post_user_time_idx ON public.t_post USING btree (user_id, created_at DESC);


--
-- Name: child_cascade child_cascade_parent_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.child_cascade
    ADD CONSTRAINT child_cascade_parent_id_fkey FOREIGN KEY (parent_id) REFERENCES public.parent(id) ON DELETE CASCADE;


--
-- Name: child_restrict child_restrict_parent_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.child_restrict
    ADD CONSTRAINT child_restrict_parent_id_fkey FOREIGN KEY (parent_id) REFERENCES public.parent(id) ON DELETE RESTRICT;


--
-- PostgreSQL database dump complete
--

\unrestrict 1CzfZmYrG9JRr2gSkxUhxPwCoCdUHdiS8FsZmUSbXJCSLADATl7ufuobJD3J2LX

