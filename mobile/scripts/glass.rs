// HELIX glass material renderer. Render once, so scrolling never needs a blur pass.
use std::{f64::consts::TAU,io::{self, Write}};
type Color = [f64;3];

fn mix(a:Color,b:Color,t:f64)->Color{
    let k=t.clamp(0.,1.);
    std::array::from_fn(|i|a[i]+(b[i]-a[i])*k)
}
fn glow(t:f64)->f64 { (-t*t).exp() }
fn sky(x:f64,y:f64)->Color{
    let white=[250.,253.,255.];
    let mut c=mix([223.,237.,255.],[233.,227.,255.],y);
    c=mix(c,white,glow((x-0.13)*2.)*glow((y-0.19)*4.));
    c=mix(c,[115.,220.,255.],0.68*glow((x-0.9)*3.)*glow((y-0.25)*4.));
    // Interleaved strands with refracted edges and narrow specular highlights.
    for (cx,cy,tilt,phase) in [(0.91,0.18,0.77_f64,0.),(0.12,0.73,-0.63,2.5)]{
        let u=x-cx;
        let v=(y-cy)*2.14;
        let a=u*tilt.cos()+v*tilt.sin();
        let b=v*tilt.cos()-u*tilt.sin();
        let r=((a/0.55).powi(2)+(b/0.24).powi(2)).sqrt();
        let angle=(b/0.24).atan2(a/0.55);
        let t=(r-1.)/(0.21+0.07*angle.sin());
        let tint=mix([0.,201.,251.],[124.,89.,255.],0.5+0.5*(angle*2.+phase).cos());
        c=mix(c,tint,0.28*glow(t*0.42));
        c=mix(c,tint,0.86*glow((t-0.27)*1.25));
        c=mix(c,white,0.85*glow((t+0.34)*2.));
        c=mix(c,white,0.56*glow((t-0.9)*5.));
    }
    c
}
fn main(){
    let mut out=io::BufWriter::new(io::stdout());
    for (n,(w,h)) in [(864,1848),(480,100)].into_iter().chain(std::iter::repeat((192,192)).take(101)).enumerate(){
        for j in 0..h { for i in 0..w{
            let x=(i as f64+0.5)/w as f64;
            let y=(j as f64+0.5)/h as f64;
            let (color,alpha)=match w{
                864=>(sky(x,y),1.),
                480=>(mix([0.,108.,201.],[98.,53.,220.],x*0.86+y*0.14),1.),
                _=>{
                    let r=(x-0.5).hypot(y-0.5);
                    let a=(x-0.5).atan2(0.5-y).rem_euclid(TAU)/TAU;
                    let edge=(1.-((r-0.423).abs()-0.037)*240.).clamp(0.,1.);
                    let tint=mix([1.,183.,235.],[100.,63.,234.],a);
                    (if a*100. < (n-2) as f64 { tint } else { [215.,227.,249.] },edge)
                }
            };
            out.write_all(&[color[0] as u8,color[1] as u8,color[2] as u8,(alpha*255.) as u8]).unwrap();
        }}
    }
}
