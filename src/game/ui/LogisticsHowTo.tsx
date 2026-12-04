import { ArrowLeft, Play } from "lucide-react";
import { initAudio, play } from "../audio";
import { useUI } from "../store";
import { Button } from "@/components/ui/button";

const CONTENT = [
  null,
  {
    title: "Armazenagem e entrega",
    subtitle:
      "3 ondas crescentes no galpão: identifique produtos por cor, letra (A/B/C) e símbolo (▲/◆/●), respeite FEFO/LIFO e acelere os pedidos.",
    steps: [
      [
        "1 · Ondas e Fornecedor",
        "O turno tem 3 ondas (Aquecimento, Pico e Black Friday). A cada onda chegam caminhões de fornecedor ao Recebimento com tempo limitado: descarregue rápido antes da partida!",
      ],
      [
        "2 · Cor, Letra e Guia no Piso",
        "Lanterna = A ▲ Amarelo, Rádio = B ◆ Azul, Controle = C ● Verde. Ao carregar um palete, a seta no piso guia até a vaga certa e o destaque FEFO marca o lote mais antigo.",
      ],
      [
        "3 · Cooperação no Nível 2",
        "A paleteira abastece a base e a empilhadeira (garfo > 0,9 m com R/F ou ]/[) ergue ao nível 2. Quando os dois colaboram no mesmo corredor ou carga, o time ganha bônus coop!",
      ],
      [
        "4 · Pedidos VIP, Combo e Relâmpago",
        "Cumpra os pedidos na faixa certa da Expedição (Casa Azul/Laranja) dentro do prazo para multiplicar moedas em sequência. Fique de olho nos mini-objetivos relâmpago!",
      ],
      [
        "5 · Caixas, Caminhão e Casas",
        "E pega caixas na expedição e carrega pela traseira do caminhão (até 6). F (ou Ctrl direito) entra e sai; entregue com E/ENTER na casa da mesma cor (+50 TurnoCoins).",
      ],
      [
        "6 · AGVs nos Corredores e Óleo",
        "Além do AGV da Oficina, AGVs autônomos patrulham os corredores do Porta-paletes: dê passagem! Poças de óleo ficam no piso até serem limpas com E/ENTER (1,5 s, +5 coins).",
      ],
    ],
  },
  {
    title: "Distribuição multimodal",
    subtitle:
      "Cada caixa ou palete tem etiqueta para um dos 4 modais (Rodoviário, Ferroviário, Aéreo e Marítimo), sem veículos motorizados nesta fase.",
    steps: [
      [
        "1 · Leia a etiqueta e o produto",
        "Ao pegar a carga, o HUD mostra o modal de destino e a cor/símbolo do produto. Confira antes de levar à baia.",
      ],
      [
        "2 · Caixas à mão, paletes na paleteira",
        "Caixas vão à mão com Espaço ou E (Beni: K ou ENTER). Paletes exigem paleteira (E/ENTER conecta e solta) — não há empilhadeira nem caminhão aqui.",
      ],
      [
        "3 · Distribua nos 4 modais",
        "Entregue na área correta (Rodoviário, Ferroviário, Aéreo ou Marítimo). Siga a seta de chão e o indicador do HUD.",
      ],
      [
        "4 · Óleo, luz e eventos",
        "Poças de óleo ficam no piso até serem limpas com E/ENTER (1,5 s, +5 coins). Quadro elétrico (R) restaura apagões; evitar quedas de carga mantém o combo.",
      ],
    ],
  },
] as const;

export function LogisticsHowTo({ level }: { level: number }) {
  const start = useUI((s) => s.start);
  const close = useUI((s) => s.closeTutorial);
  const inGame = useUI((s) => s.screen !== "menu");
  const content = CONTENT[level] ?? CONTENT[1];
  if (!content) return null;
  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-background/95 backdrop-blur-sm">
      <div className="plate mx-auto my-6 max-w-3xl overflow-hidden rounded-lg">
        <div className="hazard-stripes h-2" />
        <div className="p-5 md:p-7">
          <div className="text-xs font-bold uppercase tracking-[0.3em] text-primary">
            Turno Caótico · referência rápida · Fase {level + 1}
          </div>
          <h2 className="mt-1 font-display text-5xl font-black uppercase">{content.title}</h2>
          <p className="mt-2 text-muted-foreground">{content.subtitle}</p>
          <div className="mt-5 grid gap-3 sm:grid-cols-2">
            {content.steps.map(([title, text]) => (
              <section key={title} className="rounded-md bg-background/60 p-4">
                <h3 className="font-display text-xl font-black uppercase text-primary">{title}</h3>
                <p className="mt-1 text-sm text-muted-foreground">{text}</p>
              </section>
            ))}
          </div>
          {level === 1 && (
            <div className="mt-5 border-t border-border pt-3 text-sm">
              <strong>Câmera e tela dividida:</strong> em 2–4 jogadores locais, cada um tem seu
              quadrante (1 jogador usa mouse e <b>C</b>/<b>R3</b> na empilhadeira; Jogador 2 gira a
              câmera com <b>,</b> e <b>.</b> ou analógico direito; jogadores 3 e 4 usam controles
              com analógico direito e <b>R3</b>). Esc pausa e libera o mouse.
            </div>
          )}
          <div className="mt-6 flex justify-end gap-2">
            <Button
              variant="outline"
              className="btn-steel"
              onClick={() => {
                play("click");
                close();
              }}
            >
              <ArrowLeft /> Voltar
            </Button>
            <Button
              className="btn-industrial"
              onClick={() => {
                initAudio();
                play("click");
                start();
              }}
            >
              <Play /> {inGame ? "Reiniciar turno" : "Iniciar turno"}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
