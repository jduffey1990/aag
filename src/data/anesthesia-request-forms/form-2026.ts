// Anesthesia Request Form 2026, transcribed in order from
// reference/assets/pdfs/Anesthesia Request Form 2026.pdf.
// Pages 1 and 2 are shared with 2027 (common.ts). Pages 3 and 4, the
// financial agreement in English and Spanish, are written out here word for
// word, including the PDF's own spacing before commas and colons and its
// missing accents ("sera", "pediatrico").

import { GENERAL_INFO_SECTION, REQUEST_SECTION, initialHere, signatureRow } from './common';
import type { RequestFormData } from './types';

export const FORM_2026: RequestFormData = {
  id: 'request-form-2026',
  sections: [
    REQUEST_SECTION,
    GENERAL_INFO_SECTION,
    {
      id: 'financial-agreement',
      part: 'patient',
      blocks: [
        { type: 'heading', level: 2, text: ['FINANCIAL AGREEMENT 2026'] },
        { type: 'paragraph', text: ['We offer the following methods of payment for services provided.'] },
        {
          type: 'list',
          items: [
            [
              ['Cash, Check, Debit Card, Mastercard, Visa, Discover & American Express Accepted'],
              [{ text: 'Payment in full is due when services are performed.', strong: true }],
            ],
            [
              [
                'A 500 dollar deposit may be required prior to the appointment to secure your spot on the schedule. Refunds for canceled appointments may be considered on a case by case basis.',
              ],
            ],
          ],
        },
        {
          type: 'fees',
          rows: [
            { term: 'Adults:', value: '$950.00 for the first hour, $195.00 for each additional 15 minutes.' },
            {
              term: 'Children presenting for oral rehabilitation/pediatric dentistry:',
              value: '$1290.00 for the first two hours, $195.00 for each additional 15 minutes.',
            },
            {
              term: 'Children presenting for other procedures:',
              value: '$950.00 for the first hour, $195.00 for each additional 15 minutes.',
            },
          ],
        },
        { type: 'heading', level: 3, id: 'fa-insurance', text: ['Dental/Medical Insurance:'] },
        { type: 'paragraph', text: [{ text: 'We do not accept any private insurance.', strong: true }] },
        {
          type: 'paragraph',
          text: [
            'As a courtesy to you, upon request we will provide you the dental/medical codes for the anesthesia services provided. You can then submit this to your insurance company directly for reimbursement. We have found the percentage of reimbursement varies widely among different insurance carriers and suggest you contact your insurance company in advance for more information. Furthermore, no guarantee is made that any of the anesthesia cost will be reimbursed.',
          ],
        },
        initialHere('fa-insurance-initials', 'fa-insurance'),
        { type: 'heading', level: 3, id: 'fa-medicaid', text: ['For our patients with Colorado Medicaid'] },
        {
          type: 'paragraph',
          text: [
            'If your Medicaid insurance is not active, or if Medicaid does not reimburse for the services provided, you will be financially responsible out of pocket. Non-covered services may be recommended when beneficial. These non-covered services are subject to collection of payment at the time of service.',
          ],
        },
        initialHere('fa-medicaid-initials', 'fa-medicaid'),
        { type: 'heading', level: 3, id: 'fa-chp', text: ['For our patients with CHP+ and TRICARE'] },
        {
          type: 'paragraph',
          text: [
            'Anesthesia in-office is not a covered benefit under CHP+, and we do not accept TRICARE. However, we may choose to discount your anesthesia fee to a $980.00 flat rate. This discount can only be applied to pediatric restorative dentistry performed by a pediatric dentist.',
          ],
        },
        initialHere('fa-chp-initials', 'fa-chp'),
        { type: 'heading', level: 3, id: 'fa-disputes', text: ['Credit Card Disputes'] },
        {
          type: 'paragraph',
          text: [
            'If you have questions about your anesthesia fees, please contact our office for clarification. If you dispute a charge with a credit card company, our insurance carrier has authorized us to share your anesthesia records with the credit card company in defense of the charge.',
          ],
        },
        initialHere('fa-disputes-initials', 'fa-disputes'),
        { type: 'heading', level: 3, text: ['Treatment Fee Estimates'] },
        {
          type: 'paragraph',
          text: [
            'Anesthesia fees given are based on the treatment time anticipated by your dentist/surgeon. This time is only an estimate and can vary. You will be responsible for any increase in anesthesia time needed to complete your procedure and refunded if the actual anesthesia time is shorter than estimated.',
          ],
        },
        { type: 'paragraph', text: ['I understand and agree to the following Financial Policies as listed above:'] },
        signatureRow('fa', 'Signature of patient/responsible party', 'Date'),
      ],
    },
    {
      id: 'acuerdo-financiero',
      part: 'patient',
      lang: 'es',
      blocks: [
        { type: 'heading', level: 2, text: ['ACUERDO FINANCIERO 2026'] },
        { type: 'paragraph', text: ['Ofrecemos los siguientes métodos de pago por los servicios prestados.'] },
        {
          type: 'list',
          items: [
            [
              [
                {
                  text: 'Se acepta efectivo, cheque, tarjeta de débito, Mastercard, Visa, Discover y American Express',
                  em: true,
                },
              ],
              [{ text: 'El pago en su totalidad se debe cuando se realizan los servicios', strong: true }],
            ],
            [
              ['Un depósito de 500 dólares se debe hacer antes de la cita para asegurar su cita.'],
              ['Los reembolsos por citas canceladas pueden considerarse caso por caso.'],
            ],
          ],
        },
        {
          type: 'fees',
          rows: [
            {
              term: 'Adultos:',
              value: '$950.00 por la primera hora , $195.00 por cada incremento de 15 minutos a partir de entonces.',
            },
            {
              term: 'Niños que se presentan para rehabilitación oral/odontología pediátrica',
              value: '$1290.00 por las primeras dos horas , $195.00 por cada incremento de 15 minutos a partir de entonces.',
            },
            {
              term: 'Niños que se presentan para otros procedimientos:',
              value: '$950.00 por la primera hora, $195.00 por cada incremento de 15 minutos a partir de entonces.',
            },
          ],
        },
        { type: 'heading', level: 3, id: 'af-seguro', text: ['Seguro dental/médico:'] },
        {
          type: 'paragraph',
          text: [
            { text: 'No aceptamos ningún seguro privado.', strong: true, em: true },
            ' Por cortesía a usted y con previa solicitud, le proporcionaremos los códigos de los servicios de anestesia prestados. Luego usted puede enviar esto a su compañía de seguros como solicitud de reembolso. Hemos encontrado que el porcentaje de reembolso varía ampliamente entre los diferentes seguros y le sugerimos que se comunique directamente con su compañía de seguros para obtener más información antes de su cita. Además, no se garantiza que ninguno de los costos de anestesia se reembolsará.',
          ],
        },
        initialHere('af-seguro-initials', 'af-seguro', 'es'),
        {
          type: 'paragraph',
          text: [
            { text: 'Para nuestros pacientes con Colorado Medicaid', strong: true, id: 'af-medicaid' },
            ' : Si su seguro de Medicaid no está activo, o si Medicaid no reembolsa los servicios prestados, usted será financieramente responsable de su bolsillo. Se pueden recomendar servicios no cubiertos cuando sean beneficiosos. Estos servicios no cubiertos están sujetos al cobro del pago al momento del servicio.',
          ],
        },
        initialHere('af-medicaid-initials', 'af-medicaid', 'es'),
        { type: 'heading', level: 3, id: 'af-chp', text: ['Para nuestros pacientes con CHP+ y TRICARE:'] },
        {
          type: 'paragraph',
          text: [
            'La anestesia no es un beneficio cubierto por este plan de seguro. Podemos optar por descontar su tarifa de anestesia a una tarifa fija de $980.00. Este descuento sera aplicado solamente para tratamiento hecho por un dentista pediatrico.',
          ],
        },
        initialHere('af-chp-initials', 'af-chp', 'es'),
        { type: 'heading', level: 3, id: 'af-disputas', text: ['Disputas de tarjeta de crédito:'] },
        {
          type: 'paragraph',
          text: [
            'Si tiene preguntas sobre sus tarifas de anestesia, comuníquese con nuestra oficina para obtener una aclaración. Si disputa un cargo con una compañía de tarjeta de crédito, nuestra compañía de seguros nos ha autorizado a compartir sus registros de anestesia con la compañía de tarjeta de crédito en defensa del cargo.',
          ],
        },
        initialHere('af-disputas-initials', 'af-disputas', 'es'),
        { type: 'heading', level: 3, text: ['Estimados de tratamiento:'] },
        {
          type: 'paragraph',
          text: [
            'Los honorarios de anestesia se basan en el tiempo de tratamiento previsto por su dentista/cirujano. Este tiempo es sólo una estimación y puede variar. Usted será responsable de cualquier aumento en el tiempo de anestesia necesario para completar su procedimiento y se le reembolsará si el tiempo de anestesia real es más corto que el estimado.',
          ],
        },
        {
          type: 'paragraph',
          text: ['Entiendo y estoy de acuerdo con las siguientes políticas financieras que se enumeran anteriormente:'],
        },
        signatureRow('af', 'Firma del paciente / parte responsable', 'Fecha'),
      ],
    },
  ],
};
