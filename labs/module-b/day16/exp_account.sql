--
-- PostgreSQL database dump
--

\restrict lSdMkjc6gs9Jz0YbED0D31Psz1Wunme1jn4iQUEMZTh5y0uW96xPcgHiUGJOD1e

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
-- Data for Name: exp_account; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.exp_account (id, balance, version, note) FROM stdin;
1	150.00	2	\N
101	100.00	1	vip
103	0.00	1	vip
2	51.00	1	\N
\.


--
-- Name: exp_account exp_account_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.exp_account
    ADD CONSTRAINT exp_account_pkey PRIMARY KEY (id);


--
-- Name: exp_account_note_partial_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX exp_account_note_partial_idx ON public.exp_account USING btree (note) WHERE (balance > (0)::numeric);


--
-- PostgreSQL database dump complete
--

\unrestrict lSdMkjc6gs9Jz0YbED0D31Psz1Wunme1jn4iQUEMZTh5y0uW96xPcgHiUGJOD1e

