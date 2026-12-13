# Charlie a Capivara — Floresta 3D ao Vivo

Recriação da arquitetura do "Floresta 3D ao Vivo" (oricinho.com.br) com personagem próprio (Charlie a capivara), assets originais e stack 100% browser/grátis.

## 🎯 Status Atual

✅ **Etapa 1 Concluída: Mundo 3D + Personagem**
- Cena Three.js com React Three Fiber
- Terreno circular, iluminação dinâmica (sol/lua baseada em `light` 0-1)
- 25+ objetos interativos (árvores, toca, lagoa, pedras, arbustos, flores, computador)
- Ambiente vivo: estações, ciclo dia/noite, clima, temperatura, umidade
- Personagem placeholder (cápsula com olhos) + suporte a modelo .glb
- OrbitControls + sistema "alcançar e olhar"
- Loop de decisão autônomo a cada ~30s com score de urgência real
- UI overlay: pensamentos, log de ações, inspeção de objetos

🔄 **Próximas Etapas**
- [ ] Etapa 2: Memória IndexedDB (Dexie.js) com tombstones, FTS, influences
- [ ] Etapa 3: Loop de decisão completo com necessidades, curiosidade, elegíveis
- [ ] Etapa 4: 4 Agentes LLM (WebLLM Qwen3.5-4B)
- [ ] Etapa 5: Pesquisa autônoma Wikipedia (fluxo 7 etapas)
- [ ] Etapa 6: Desenho pipeline (intenção LLM + SVG procedural)
- [ ] Etapa 7: UI completa (Chat, Diário, Grafo visual D3.js)
- [ ] Etapa 8: PWA, Polish, README final

## 🚀 Como Rodar

### Pré-requisitos
- Node.js 18+
- Blender (para exportar modelo .glb)

### Instalação
```bash
cd capivara-app
npm install
```

### Exportar Modelo da Capivara (.blend → .glb)
**Opção 1: Script Batch (Windows)**
```cmd
export-glb.bat
```

**Opção 2: PowerShell**
```powershell
.\export-glb.ps1
```

**Opção 3: Comando Manual**
```bash
blender -b public/capybara.blend -o public/capybara.glb -F GLB \
  --export-draco-mesh-compression-enable 1 \
  --export-draco-mesh-compression-level 10 \
  --export-draco-position-quantization 14 \
  --export-draco-normal-quantization 10 \
  --export-draco-texcoord-quantization 12 \
  --export-draco-generic-quantization 12 \
  --export-draco-compress-object-ids 1 \
  --export-apply-modifiers 1 \
  --export-yup 1
```

### Desenvolvimento
```bash
npm run dev
# Abre em http://localhost:5173
```

### Build de Produção
```bash
npm run build
# Saída em dist/
```

## 📁 Estrutura do Projeto

```
capivara-app/
├── public/
│   ├── capybara.blend      # Modelo original (Blender)
│   ├── capybara.glb        # Exportado (rodar script acima)
│   └── favicon.svg
├── src/
│   ├── main.jsx            # Entry point
│   ├── App.jsx             # Componente principal
│   ├── App.css             # Estilos globais
│   ├── index.css           # Reset CSS
│   ├── world/
│   │   ├── World.jsx       # Cena Three.js principal
│   │   ├── worldObjects.js # 25+ objetos interativos
│   │   └── environment.js  # Simulação ambiente vivo
│   ├── character/
│   │   └── Character.jsx   # Personagem + pathfinding
│   ├── memory/             # (Etapa 2) IndexedDB + Grafo
│   ├── agents/             # (Etapa 4) 4 Agentes LLM
│   ├── decision/           # (Etapa 3) Loop de decisão
│   ├── search/             # (Etapa 5) Wikipedia API
│   ├── draw/               # (Etapa 6) Pipeline desenho
│   ├── ui/                 # (Etapa 7) Chat, Diário, Grafo
│   └── llm/                # (Etapa 4) WebLLM wrapper
└── package.json
```

## 🎮 Controles

| Ação | Controle |
|------|----------|
| Rotacionar câmera | Botão esquerdo + arrastar |
| Zoom | Scroll / Pinça |
| Pan | Botão direito + arrastar / Shift + arrastar |
| Inspecionar objeto | Clique no objeto |
| Fechar painel | Botão "Fechar" ou clique fora |

## 🌍 Ambiente Vivo

O ambiente simula tempo próprio (separado do tempo real):
- **Estação**: Primavera → Verão → Outono → Inverno (ciclo de 7 dias simulação)
- **Ciclo dia/noite**: 24h simulação = 1 min real (ajustável via `TIME_SCALE`)
- **Luz (0-1)**: Controla cor/intensidade do sol/lua e névoa
- **Clima**: Clear → Cloudy → Rain → Storm (Markov chain)
- **Temperatura/Umidade**: Variam por hora, estação e clima

## 🧠 Loop de Decisão (30s)

A cada ~30 segundos, Charlie calcula urgência (0-100) para 14 ações:
- `idle`, `wander`, `seek_food`, `sleep`, `explore`, `play`, `socialize`, `hide`, `come_to_user`, `go_to`, `experiment`, `research`, `draw`, `request`

Fatores: fome, energia, curiosidade, hora, mundo, repetição.
Escolhe a de maior urgência, registra pensamento: `"Decidi {acao}: {desc} (urgencia {n}, {x} elegiveis, {y} inelegiveis)"`

## 📦 Stack Tecnológica

| Camada | Tecnologia |
|--------|------------|
| Frontend | React 18 + Vite |
| 3D | Three.js + @react-three/fiber + @react-three/drei |
| Estado | React hooks (futuro: Zustand) |
| Banco | IndexedDB via Dexie.js (Etapa 2) |
| LLM | WebLLM (Qwen3.5-4B) (Etapa 4) |
| Busca | Wikipedia REST API (Etapa 5) |
| Desenho | SVG procedural (Etapa 6) |
| Grafo | D3.js ou Canvas (Etapa 7) |
| PWA | Vite PWA Plugin (Etapa 8) |

## 📝 Licença

Projeto original inspirado em oricinho.com.br — recriação arquitetural com assets próprios.
Uso educacional e experimental.

---

**Desenvolvido com 💚 para a capivara Charlie**