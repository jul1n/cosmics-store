# Déployer Cosmics Store + Passerelle MCP sur ton VPS Oracle (`cosmics.fr`)

Ce guide permet de mettre en ligne la vitrine **Cosmics Store v3** sur `https://cosmics.fr/` et, en option, d’exposer la passerelle **MCP HTTP distante** sur `https://cosmics.fr/mcp`.

---

## 1. Générer l’archive propre (local)

```bash
node scripts/build_vps_bundle.mjs
```

Cela crée `cosmics-fr-v3-deploy.zip` contenant uniquement les fichiers publics de production (`index.html`, `style.css`, `app.js`, `sw.js`, `manifest.webmanifest`, `partage.png`, `robots.txt`, `sitemap.xml`, `llms.txt`, `.well-known/`, `assets/`, `data/`, `docs/`, `mcp/`), sans aucun fichier de travail privé.

---

## 2. Déployer le site statique sur le VPS

```bash
scp cosmics-fr-v3-deploy.zip ubuntu@cosmics.fr:/tmp/
ssh ubuntu@cosmics.fr "sudo unzip -o /tmp/cosmics-fr-v3-deploy.zip -d /var/www/cosmics.fr && rm /tmp/cosmics-fr-v3-deploy.zip"
```

---

## 3. Activer la passerelle MCP HTTP (`https://cosmics.fr/mcp`) *(optionnel)*

### Service `systemd` (`/etc/systemd/system/cosmics-mcp.service`)
```ini
[Unit]
Description=Cosmics Store Remote MCP HTTP Server
After=network.target

[Service]
Type=simple
WorkingDirectory=/var/www/cosmics.fr
ExecStart=/usr/bin/node /var/www/cosmics.fr/mcp/http-server.mjs
Environment=HOST=127.0.0.1
Environment=PORT=3333
Restart=on-failure

[Install]
WantedBy=multi-user.target
```

```bash
sudo systemctl daemon-reload
sudo systemctl enable --now cosmics-mcp
curl http://127.0.0.1:3333/health
```

### Bloc Nginx (`cosmics.fr`)
```nginx
location = /mcp {
    proxy_pass http://127.0.0.1:3333/mcp;
    proxy_set_header Host $host;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
}

location = /.well-known/cosmics-store.json {
    add_header Access-Control-Allow-Origin "*";
    default_type application/json;
}

location /data/ {
    add_header Access-Control-Allow-Origin "*";
}
```
