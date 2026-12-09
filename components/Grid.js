"use client";

import CardWithImage from "@/components/CardWithImage";



export default function Grid({items, mode}) {



    return(
        <div className='grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 min-h-[300px]'>
            {items && items.map((item, index) => ( // Destructure 'title' directly
            <CardWithImage key={item.domainBytecode ?? item.opensea_url ?? index} item={item} mode={mode}/>
            ))}
      </div>
    )
}