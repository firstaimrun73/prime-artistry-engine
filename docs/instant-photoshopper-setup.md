# Instant Photoshopper setup

## SITE_URL
Set edge function secret `SITE_URL=https://www.motio2edit.com`

## R2 CORS (private bucket)
Allowed origins:
- https://www.motio2edit.com
- https://motio2edit.com
- Motio2edit Vercel preview hosts (`*.vercel.app` containing `motio2edit`)

Methods: PUT, GET  
Headers: content-type

## Admin
```sql
insert into ps_admins values ('<auth.users id>');
```
