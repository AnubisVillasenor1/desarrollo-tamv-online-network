#include "../msr_journal.h"
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#define CHECK(x) do { if (!(x)) { fprintf(stderr, "FALLO %s:%d: %s\n", __FILE__, __LINE__, #x); exit(1); } } while (0)

/* ---- SHA-256 mínimo para pruebas en host (en Zephyr: psa_hash_compute) ---- */
static const uint32_t K[64]={0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2};
#define ROR(x,n) (((x)>>(n))|((x)<<(32-(n))))
static void sha256(const uint8_t *d, size_t n, uint8_t out[32]){
  uint32_t h[8]={0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19};
  size_t total=((n+9+63)/64)*64; uint8_t *m=calloc(total,1); memcpy(m,d,n); m[n]=0x80;
  uint64_t bits=(uint64_t)n*8; for(int i=0;i<8;i++) m[total-1-i]=(uint8_t)(bits>>(8*i));
  for(size_t o=0;o<total;o+=64){ uint32_t w[64];
    for(int i=0;i<16;i++) w[i]=(uint32_t)m[o+4*i]<<24|(uint32_t)m[o+4*i+1]<<16|(uint32_t)m[o+4*i+2]<<8|m[o+4*i+3];
    for(int i=16;i<64;i++){ uint32_t s0=ROR(w[i-15],7)^ROR(w[i-15],18)^(w[i-15]>>3), s1=ROR(w[i-2],17)^ROR(w[i-2],19)^(w[i-2]>>10); w[i]=w[i-16]+s0+w[i-7]+s1; }
    uint32_t a=h[0],b=h[1],c=h[2],dd=h[3],e=h[4],f=h[5],g=h[6],hh=h[7];
    for(int i=0;i<64;i++){ uint32_t S1=ROR(e,6)^ROR(e,11)^ROR(e,25), ch=(e&f)^(~e&g), t1=hh+S1+ch+K[i]+w[i], S0=ROR(a,2)^ROR(a,13)^ROR(a,22), mj=(a&b)^(a&c)^(b&c), t2=S0+mj;
      hh=g;g=f;f=e;e=dd+t1;dd=c;c=b;b=a;a=t1+t2; }
    h[0]+=a;h[1]+=b;h[2]+=c;h[3]+=dd;h[4]+=e;h[5]+=f;h[6]+=g;h[7]+=hh; }
  for(int i=0;i<8;i++){ out[4*i]=h[i]>>24; out[4*i+1]=h[i]>>16; out[4*i+2]=h[i]>>8; out[4*i+3]=h[i]; } free(m);
}

/* ---- Almacén en memoria con inyección de fallos ---- */
typedef struct { uint8_t buf[1<<16]; uint64_t len; int fail_sync; int torn_bytes; } mem_t;
static int m_size(void*c,uint64_t*o){*o=((mem_t*)c)->len;return 0;}
static int m_read(void*c,uint64_t off,void*b,size_t n){mem_t*m=c; if(off+n>m->len)return -1; memcpy(b,m->buf+off,n);return 0;}
static int m_append(void*c,const void*b,size_t n){mem_t*m=c; size_t w=m->torn_bytes?(size_t)m->torn_bytes:n; memcpy(m->buf+m->len,b,w); m->len+=w; return m->torn_bytes?-1:0;}
static int m_sync(void*c){return ((mem_t*)c)->fail_sync?-1:0;}
static int m_trunc(void*c,uint64_t l){((mem_t*)c)->len=l;return 0;}
static msr_j_io_t io(mem_t*m){msr_j_io_t i={m,m_size,m_read,m_append,m_sync,m_trunc};return i;}

#define ALGS (1u<<MSR_SIG_ED25519)
static uint8_t H(int x,uint8_t out[32]){memset(out,x,32);return 0;}
static msr_j_spent_t T[64];
#define OPEN(j,m) msr_j_open(&(j),io(&(m)),sha256,T,64,ALGS)
#define RES(j,par,chi,h,ep) msr_j_reserve(&(j),3,1,0,1,(ep),(h),(par),(chi),1000,0,MSR_SIG_ED25519)

int main(void){
  uint8_t d[32]; sha256((const uint8_t*)"abc",3,d);
  CHECK(d[0]==0xba && d[1]==0x78 && d[31]==0xad);                       /* vector NIST de SHA-256("abc") */

  static mem_t m; msr_j_t j; uint8_t p1[32],p2[32],p3[32],c1[32],c2[32],c3[32],cx[32];
  H(1,p1);H(2,p2);H(3,p3);H(11,c1);H(12,c2);H(13,c3);H(99,cx);

  CHECK(OPEN(j,m)==0);
  CHECK(RES(j,p1,c1,1,5)==MSR_J_OK); CHECK(RES(j,p2,c2,2,5)==MSR_J_OK); CHECK(RES(j,p3,c3,3,5)==MSR_J_OK);
  CHECK(m.len==3*MSR_J_REC_SIZE);
  CHECK(RES(j,p1,cx,1,5)==MSR_J_E_SPENT);                               /* fork bloqueado */
  CHECK(RES(j,p1,c1,1,5)==MSR_J_OK_REPLAY);                             /* idempotente */
  CHECK(m.len==3*MSR_J_REC_SIZE);                                       /* y no escribe de más */

  CHECK(OPEN(j,m)==0);                                                  /* "reinicio" */
  CHECK(j.next_seq==3 && j.local_height==3 && j.truncated_bytes==0);
  CHECK(RES(j,p2,cx,2,5)==MSR_J_E_SPENT);                               /* el fork sigue cerrado tras reiniciar */

  /* escritura interrumpida: cola parcial se descarta y todo lo previo se conserva */
  m.torn_bytes=50; uint8_t p4[32],c4[32]; H(4,p4);H(14,c4);
  CHECK(RES(j,p4,c4,4,5)==MSR_J_E_IO); m.torn_bytes=0;
  CHECK(OPEN(j,m)==0 && j.truncated_bytes==50 && j.next_seq==3);
  CHECK(RES(j,p4,c4,4,5)==MSR_J_OK);

  /* sync que falla: NO debe devolver éxito */
  m.fail_sync=1; uint8_t p5[32],c5[32]; H(5,p5);H(15,c5); uint64_t before=m.len;
  CHECK(RES(j,p5,c5,5,5)==MSR_J_E_IO); m.fail_sync=0;
  CHECK(RES(j,p5,c5,5,5)==MSR_J_E_IO);                                  /* cerrado: sin reabrir no se escribe tras un fallo (evita seq duplicada) */
  CHECK(!msr_j_is_spent(&j,3,1,0,5,p5,NULL));                           /* sin éxito => no se firma y no queda marcado en memoria */
  m.len=before;                                                          /* el dato no sincronizado se pierde en un corte de energía */

  /* corrupción en medio del diario: fallo cerrado */
  { static mem_t k; memcpy(&k,&m,sizeof k); k.buf[MSR_J_REC_SIZE+60]^=0xFF;
    CHECK(OPEN(j,k)==MSR_J_E_CORRUPT); }

  /* cadena rota con CRC rehecho no pasa */
  { static mem_t k; memcpy(&k,&m,sizeof k); /* registro 1: cambiar prev y recalcular no es posible sin CRC propio -> cambiar seq invalida CRC */
    k.buf[MSR_J_REC_SIZE+24]^=1; CHECK(OPEN(j,k)!=MSR_J_OK); }

  /* marca de agua / anti-rollback */
  CHECK(OPEN(j,m)==0 && j.local_height==4);
  CHECK(msr_j_check_rollback(&j,5,4)==MSR_J_OK);
  CHECK(msr_j_check_rollback(&j,5,9)==MSR_J_E_ROLLBACK);                /* pares ya vieron altura 9 */
  CHECK(msr_j_check_rollback(&j,6,0)==MSR_J_E_ROLLBACK);                /* época posterior */
  uint8_t head[32]; H(77,head);
  CHECK(msr_j_watermark(&j,3,5,9,head,2000,0)==MSR_J_OK);
  CHECK(OPEN(j,m)==0 && j.wm_height==9 && j.wm_epoch==5);
  CHECK(msr_j_check_rollback(&j,0,0)==MSR_J_E_ROLLBACK);                /* la marca persistida (9) supera la altura local (4) */

  /* diario truncado en límite de registro (respaldo viejo): reabre válido pero la marca de agua lo delata */
  { static mem_t k; memcpy(&k,&m,sizeof k); k.len=2*MSR_J_REC_SIZE;
    CHECK(OPEN(j,k)==0 && j.local_height==2);
    CHECK(msr_j_check_rollback(&j,5,4)==MSR_J_E_ROLLBACK); }

  /* época no retrocede; algoritmo no permitido; tabla llena */
  CHECK(OPEN(j,m)==0);
  CHECK(RES(j,p5,c5,5,4)==MSR_J_E_EPOCH);
  CHECK(msr_j_reserve(&j,3,1,0,1,6,5,p5,c5,1,0,MSR_SIG_MLDSA44)==MSR_J_E_ALG);
  CHECK(msr_j_reserve(&j,3,1,1,1,6,5,p5,c5,1,0,MSR_SIG_ED25519)==MSR_J_E_ARG); /* slot >= k_max */
  { msr_j_t s; msr_j_spent_t tiny[1]; static mem_t e;
    CHECK(msr_j_open(&s,io(&e),sha256,tiny,1,ALGS)==0);
    CHECK(msr_j_reserve(&s,3,1,0,1,1,1,p1,c1,1,0,MSR_SIG_ED25519)==MSR_J_OK);
    CHECK(msr_j_reserve(&s,3,1,0,1,1,2,p2,c2,1,0,MSR_SIG_ED25519)==MSR_J_E_FULL); }

  puts("journal: todas las pruebas pasaron"); return 0;
}
