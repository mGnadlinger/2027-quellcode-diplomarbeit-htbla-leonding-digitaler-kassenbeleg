-- Demo data for the Angular "Demo Bon" page.
-- Runs on every dev/test startup (Quarkus loads import.sql by default in dev/test mode) against the
-- persistent dev database (quarkus.hibernate-orm.database.generation=update creates missing tables
-- but never drops existing data). Every insert below is guarded with "where not exists", so the demo
-- rows are inserted once and left alone afterwards - any other personalization/invoice you create
-- manually stays in the database across backend restarts, exactly like the demo rows themselves.
--
-- Fixed IDs use a high sentinel (900000001) well out of range of normal auto-generated IDENTITY
-- values, so they never collide with real rows and the identity sequence never needs resetting.

-- Test user that owns the demo personalization below, so it's ready to log in with immediately.
-- Unlike the rows further down, this one is force-synced on every startup (insert if missing, then
-- update unconditionally) so the login credentials never drift - e.g. if someone renames the account
-- via the app. Its personalization/invoice/items/payment stay untouched across restarts like normal.
insert into app_user
    (id, name, email)
select 900000001, 'Gärtnerei Blütenzauber', 'organisation@bluetenzauber.com'
where not exists (select 1 from app_user where id = 900000001);

update app_user set name = 'Gärtnerei Blütenzauber', email = 'organisation@bluetenzauber.com' where id = 900000001;

insert into invoice_personalization
    (id, personalizationcashregisterid, name, street, housenumber, city, postalcode, country,
     taxnumber, logo, accentcolor,
     show_invoiceposition, show_unitprice, show_taxletter, user_id)
select 900000001, '00000000-0000-4000-8000-000000900001', 'Gärtnerei Blütenzauber', 'Gartenweg', '7', 'Grünau', '4321', 'AUT',
      'ATU00000000',
     decode('3c73766720786d6c6e733d22687474703a2f2f7777772e77332e6f72672f323030302f737667222076696577426f783d223020302032343020323430222077696474683d2232343022206865696768743d22323430223e0a20203c646566733e0a202020203c72616469616c4772616469656e742069643d226267222063783d22353025222063793d223432252220723d22373025223e0a2020202020203c73746f70206f66667365743d223025222073746f702d636f6c6f723d2223666666376563222f3e0a2020202020203c73746f70206f66667365743d2231303025222073746f702d636f6c6f723d2223666665396337222f3e0a202020203c2f72616469616c4772616469656e743e0a202020203c6c696e6561724772616469656e742069643d22706574616c222078313d223025222079313d223025222078323d2231303025222079323d2231303025223e0a2020202020203c73746f70206f66667365743d223025222073746f702d636f6c6f723d2223663437326138222f3e0a2020202020203c73746f70206f66667365743d2231303025222073746f702d636f6c6f723d2223653035333863222f3e0a202020203c2f6c696e6561724772616469656e743e0a202020203c6c696e6561724772616469656e742069643d226c656166222078313d223025222079313d223025222078323d2231303025222079323d2231303025223e0a2020202020203c73746f70206f66667365743d223025222073746f702d636f6c6f723d2223366662663661222f3e0a2020202020203c73746f70206f66667365743d2231303025222073746f702d636f6c6f723d2223336638663435222f3e0a202020203c2f6c696e6561724772616469656e743e0a20203c2f646566733e0a0a20203c7265637420783d22342220793d2234222077696474683d2232333222206865696768743d22323332222072783d223336222066696c6c3d2275726c282362672922207374726f6b653d222366306439623022207374726f6b652d77696474683d2232222f3e0a0a20203c67207472616e73666f726d3d227472616e736c617465283132302c31303229223e0a202020203c212d2d207374656d202d2d3e0a202020203c7061746820643d224d302c31302043202d342c3430202d342c363020302c3738222066696c6c3d226e6f6e6522207374726f6b653d2275726c28236c6561662922207374726f6b652d77696474683d223622207374726f6b652d6c696e656361703d22726f756e64222f3e0a202020203c212d2d206c6561766573202d2d3e0a202020203c7061746820643d224d302c34362043202d32362c3430202d33342c3230202d32322c342043202d362c313020322c323820302c3436205a222066696c6c3d2275726c28236c65616629222f3e0a202020203c7061746820643d224d322c363020432032382c35342033362c33342032342c3138204320382c323420302c343220322c3630205a222066696c6c3d2275726c28236c65616629222f3e0a0a202020203c212d2d20666c6f77657220706574616c73202d2d3e0a202020203c673e0a2020202020203c656c6c697073652063783d2230222063793d222d3236222072783d223133222072793d223232222066696c6c3d2275726c2823706574616c29222f3e0a2020202020203c656c6c697073652063783d2230222063793d222d3236222072783d223133222072793d223232222066696c6c3d2275726c2823706574616c2922207472616e73666f726d3d22726f7461746528373229222f3e0a2020202020203c656c6c697073652063783d2230222063793d222d3236222072783d223133222072793d223232222066696c6c3d2275726c2823706574616c2922207472616e73666f726d3d22726f746174652831343429222f3e0a2020202020203c656c6c697073652063783d2230222063793d222d3236222072783d223133222072793d223232222066696c6c3d2275726c2823706574616c2922207472616e73666f726d3d22726f746174652832313629222f3e0a2020202020203c656c6c697073652063783d2230222063793d222d3236222072783d223133222072793d223232222066696c6c3d2275726c2823706574616c2922207472616e73666f726d3d22726f746174652832383829222f3e0a202020203c2f673e0a202020203c212d2d20666c6f7765722063656e746572202d2d3e0a202020203c636972636c652063783d2230222063793d22302220723d223132222066696c6c3d2223666663393464222f3e0a20203c2f673e0a0a20203c7465787420783d223132302220793d223139362220746578742d616e63686f723d226d6964646c652220666f6e742d66616d696c793d2247656f726769612c202754696d6573204e657720526f6d616e272c2073657269662220666f6e742d73697a653d223231222066696c6c3d22233366386634352220666f6e742d7765696768743d22373030223e426cc3bc74656e7a61756265723c2f746578743e0a20203c7465787420783d223132302220793d223231342220746578742d616e63686f723d226d6964646c652220666f6e742d66616d696c793d22417269616c2c2073616e732d73657269662220666f6e742d73697a653d22313122206c65747465722d73706163696e673d2232222066696c6c3d2223613937633365223e47c38452544e455245493c2f746578743e0a3c2f7376673e0a', 'hex'),
     '#4CAF50', true, true, true, 900000001
where not exists (select 1 from invoice_personalization where id = 900000001);

-- list_index order = TOP(0), BOTTOM_LEFT(1), BOTTOM_CENTER(2), BOTTOM_RIGHT(3) (fixed indices, see invoice.html)
insert into custom_element
    (personalization_id, list_index, isempty, elementposition, elementtype, elementalignment, elementsize, text_value, image_value)
select * from (values
    (900000001, 0, true, 'TOP', 'TEXT', 'CENTER', 'MEDIUM', null, null::bytea),
    (900000001, 1, false, 'BOTTOM_LEFT', 'TEXT', 'LEFT', 'MEDIUM',
        'Öffnungszeiten Mo-Fr 8-18 Uhr, Sa 8-13 Uhr', null::bytea),
    (900000001, 2, true, 'BOTTOM_CENTER', 'TEXT', 'CENTER', 'MEDIUM', null, null::bytea),
    (900000001, 3, false, 'BOTTOM_RIGHT', 'TEXT', 'RIGHT', 'MEDIUM',
        'facebook.com/gaertnereibluetenzauber | instagram.com/gaertnereibluetenzauber', null::bytea)
) as v(personalization_id, list_index, isempty, elementposition, elementtype, elementalignment, elementsize, text_value, image_value)
where not exists (select 1 from custom_element where personalization_id = 900000001);

-- Invoice: Gärtnerei Blütenzauber doing corporate office greening (planting, care contract, consulting)
insert into invoice
    (id, publicid, personalizationid, cashregisternumber, receiptnumber, receiptdate, receiptqrcode,
     name, customernumber, street, town, zip, country)
select 900000001, '00000000-0000-4000-8000-000000000001', 900000001, 1, 1002, timestamp '2026-07-21 14:30:00',
     '_R1-AT1_1_1-1002_2026-07-21T14:30:00_5664,10_0,00_0,00_0,00_0,00_DEMODEMODEMO=_DEMO1234_' ||
     'DEMODEMODEMODEMODEMODEMODEMODEMODEMODEMODEMODEMODEMODEMODEMODEMODEMODEMODEMODEMODEMODEMO==',
     'Musterfirma GmbH', 'K-00001', 'Musterstraße 5', 'Musterstadt', '5678', 'Österreich'
where not exists (select 1 from invoice where id = 900000001);

-- 20 line items matching Gärtnerei Blütenzauber's business (planting, plant sales, garden service, consulting)
insert into item
    (invoice_id, invoiceposition, articlenumber, description, quantity, unitname, amount, taxrate, taxletter)
select * from (values
    (900000001, 1,  'begruen-buero','Firmenbegrünung Paket "Business Innenbegrünung" (Großraumbüro)', 1, 'Stk', 890.00, 20.0, 'A'),
    (900000001, 2,  'bepflanz-aussen','Bepflanzung Außenanlage Frühjahr',                   1, 'Stk', 640.00, 20.0, 'A'),
    (900000001, 3,  'hochbeete',    'Hochbeete Bepflanzung Premium',                        1, 'Stk', 320.00, 20.0, 'A'),
    (900000001, 4,  'buero-set',    'Pflanzenlieferung Büropflanzen-Set',                   1, 'Stk', 290.00, 20.0, 'A'),
    (900000001, 5,  'blumenschmuck','Blumenschmuck Empfangsbereich',                        1, 'Stk', 180.00, 20.0, 'A'),
    (900000001, 6,  'standmiete',   'Standmiete Wochenmarkt (Tagespauschale)',              1, 'Stk',  89.00, 20.0, 'A'),
    (900000001, 7,  'pflegevertrag','Pflegevertrag Grünanlagen (Jahresgebühr)',             1, 'Stk', 450.00, 20.0, 'A'),
    (900000001, 8,  'gaertner10',   'Gärtner-Einsatz Kontingent 10 Std',                    1, 'Stk', 250.00, 20.0, 'A'),
    (900000001, 9,  'workshop-grund','Workshop "Zimmerpflanzen Grundlagen" (Tageskurs)',    2, 'TN',  210.00, 20.0, 'A'),
    (900000001, 10, 'workshop-kraeuter','Workshop "Kräutergarten Aufbaukurs"',              1, 'TN',  190.00, 20.0, 'A'),
    (900000001, 11, 'gartenberat',  'Beratung Gartengestaltung',                            4, 'Std', 145.00, 20.0, 'A'),
    (900000001, 12, 'anlieferung',  'Anlieferung & Aufbau Pflanzsystem',                     1, 'Stk', 380.00, 20.0, 'A'),
    (900000001, 13, 'gartenplanung','Individuelle Gartenplanung',                           3, 'Std', 155.00, 20.0, 'A'),
    (900000001, 14, 'saisonupdate', 'Saisonale Bepflanzung Update-Service',                 1, 'Stk', 120.00, 20.0, 'A'),
    (900000001, 15, 'ratgeber',     'Gärtnerei Blütenzauber Pflanzenpflege-Ratgeber',           2, 'Stk',  39.90, 10.0, 'B'),
    (900000001, 16, 'blumen-abo',   'Blumenabo (Jahresabo, 1 Strauß/Monat)',                1, 'Stk',  49.00, 10.0, 'B'),
    (900000001, 17, 'kraeutertoepfe','Kräutertöpfe Set',                                    2, 'Stk',   9.90, 20.0, 'A'),
    (900000001, 18, 'gartenkal27',  'Gartenkalender 2027',                                  5, 'Stk',   4.50, 20.0, 'A'),
    (900000001, 19, 'einricht-dkb', 'Einrichtungspauschale Digitaler Kassenbeleg',          1, 'Stk', 150.00, 20.0, 'A'),
    (900000001, 20, 'lieferservice','Pflanzen-Lieferservice (Pauschale)',                    1, 'Stk',  79.00, 20.0, 'A')
) as v(invoice_id, invoiceposition, articlenumber, description, quantity, unitname, amount, taxrate, taxletter)
where not exists (select 1 from item where invoice_id = 900000001);

-- Payment: full settlement by bank transfer, total = sum(quantity * amount) of all items = 5664,10
insert into payment
    (invoice_id, paymenttypenumber, description, amount)
select 900000001, 1, 'Überweisung EUR', 5664.10
where not exists (select 1 from payment where invoice_id = 900000001);
