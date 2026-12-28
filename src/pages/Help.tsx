import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";

const faqs = [
  {
    q: "O que é Cashback?",
    a: "Cashback é um valor devolvido para sua Carteira Digital depois de compras realizadas em estabelecimentos participantes. Você pode usar esse saldo em pedidos futuros elegíveis."
  },
  {
    q: "Como posso receber Cashback?",
    a: "Faça compras em um estabelecimento que tenha o Cashback ativo e finalize o pedido conforme as regras da loja. O valor será calculado sobre o valor elegível da compra."
  },
  {
    q: "Quanto vou receber de Cashback?",
    a: "O valor depende da porcentagem configurada pelo estabelecimento. Por exemplo, com 5% de Cashback em uma compra elegível de R$ 100,00, você receberá R$ 5,00."
  },
  {
    q: "Como eu recebo o Cashback?",
    a: "Após a confirmação dos requisitos do pedido pelo estabelecimento, o crédito é registrado na sua Carteira Digital e aparece no histórico de transações."
  },
  {
    q: "Tenho algum custo para ter Cashback?",
    a: "Não. Participar do programa não exige mensalidade ou taxa para o cliente. A promoção é definida pelo estabelecimento participante."
  },
  {
    q: "Quando recebo meu Cashback?",
    a: "O crédito é disponibilizado conforme a aprovação e o status do pedido. Pedidos cancelados ou não concluídos não recebem Cashback."
  },
  {
    q: "O Cashback tem validade de uso?",
    a: "Se houver um prazo de validade, ele será informado nas regras da promoção ou no histórico da transação da sua Carteira Digital."
  },
  {
    q: "Posso sacar o valor de Cashback?",
    a: "No momento, o saldo do Cashback é destinado ao uso dentro do Vaija e não pode ser sacado ou transferido para outra conta."
  },
  {
    q: "Como posso usar o Cashback?",
    a: "Acesse o checkout de um estabelecimento elegível, escolha a Carteira Digital como forma de pagamento e utilize o saldo disponível conforme o valor do pedido."
  },
  {
    q: "Posso usar meu Cashback em qualquer estabelecimento?",
    a: "Somente em estabelecimentos que aceitarem pagamento pela Carteira Digital e estiverem vinculados às regras da promoção."
  },
  {
    q: "Compras no supermercado geram Cashback?",
    a: "Isso depende do estabelecimento. A opção de Cashback precisa estar ativa na configuração da loja para a compra gerar crédito."
  },
  {
    q: "Minha compra foi cancelada, não recebo Cashback?",
    a: "Isso mesmo. Quando o pedido é cancelado ou não é concluído, o crédito de Cashback não é liberado."
  },
  {
    q: "Posso pagar o valor inteiro em Cashback?",
    a: "Sim, desde que o saldo disponível seja igual ou superior ao total elegível do pedido e a loja aceite pagamento pela Carteira Digital."
  },
  {
    q: "Fiz uma compra usando Cashback, recebo mais Cashback?",
    a: "O recebimento de novos créditos depende das regras do estabelecimento. Saldo já usado em um pedido pode não entrar no cálculo de uma nova promoção."
  },
  {
    q: "Posso pagar uma parte no Pix ou cartão e outra parte com Cashback?",
    a: "A combinação de meios de pagamento depende da disponibilidade no checkout. Se houver essa opção, ela aparecerá na tela de pagamento antes da confirmação."
  },
  {
    q: "Tenho apenas R$ 2,00 de saldo de Cashback. Posso usar para comprar?",
    a: "Você pode usar os R$ 2,00 quando o checkout permitir o pagamento pela Carteira Digital e houver saldo suficiente ou uma combinação de pagamento disponível."
  },
  {
    q: "Tenho R$ 3,00 de Cashback e minha compra deu mais. Posso comprar?",
    a: "Pode usar os R$ 3,00 no pedido se o estabelecimento aceitar pagamento parcial ou misto. Caso contrário, o saldo da Carteira precisa cobrir o total elegível."
  }
];

const Help = () => {
  const [openItem, setOpenItem] = useState("");

  return (
    <div className="min-h-screen bg-white pb-20">
      <header className="sticky top-0 z-50 h-16 bg-[#dc3a3a] text-white">
        <div className="mx-auto flex h-full max-w-3xl items-center gap-3 px-4">
          <Link to="/" aria-label="Voltar">
            <Button
              variant="ghost"
              size="icon"
              className="h-12 w-12 rounded-full bg-white/10 text-white hover:bg-white/20 hover:text-white"
            >
              <ArrowLeft className="h-7 w-7" />
            </Button>
          </Link>
          <h1 className="text-xl font-bold">Perguntas Frequentes</h1>
        </div>
      </header>

      <main className="mx-auto max-w-3xl">
        <Accordion
          type="single"
          collapsible
          value={openItem}
          onValueChange={setOpenItem}
          className="w-full"
        >
          {faqs.map((faq, index) => (
            <AccordionItem
              key={faq.q}
              value={`item-${index}`}
              className="border-b border-gray-200 px-4 data-[state=open]:bg-gray-50"
            >
              <AccordionTrigger
                className="min-h-[82px] gap-4 py-5 text-left text-base font-bold text-gray-900 hover:no-underline [&>svg]:hidden"
              >
                <span className="flex-1">{faq.q}</span>
                <Plus
                  className={`h-7 w-7 shrink-0 text-red-500 transition-transform ${
                    openItem === `item-${index}` ? "rotate-45" : ""
                  }`}
                  strokeWidth={3}
                />
              </AccordionTrigger>
              <AccordionContent className="pb-6 pr-10 text-[15px] leading-relaxed text-gray-600">
                {faq.a}
              </AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      </main>
    </div>
  );
};

export default Help;
