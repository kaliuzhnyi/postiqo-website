export function listingBody({faq, cta}) {
  return `<section class="listing-builder" aria-label="Car listing generator">
    <form id="listing-form" method="dialog" autocomplete="off">
      <div class="builder-bar">
        <h2>Vehicle details</h2>
        <div><button class="tool-text-button" id="listing-example" type="button">Use example</button>
        <button class="tool-text-button" type="reset">Clear</button></div>
      </div>
      <p class="tool-help">Start with the year, make and model. Other fields are optional.</p>
      <div class="builder-fields">
        <label>Year<input name="year" required inputmode="numeric" maxlength="4" placeholder="2023"></label>
        <label>Make<input name="make" required maxlength="55" placeholder="Toyota"></label>
        <label>Model<input name="model" required maxlength="70" placeholder="RAV4"></label>
        <label>Trim<input name="trim" maxlength="70" placeholder="XLE AWD"></label>
        <div class="builder-units">
          <label>Price<input name="price" inputmode="decimal" maxlength="14" placeholder="32,995"></label>
          <label><span class="visually-hidden">Currency</span><select name="currency"><option>CAD</option><option>USD</option></select></label>
        </div>
        <div class="builder-units">
          <label>Mileage<input name="mileage" inputmode="numeric" maxlength="12" placeholder="38,450"></label>
          <label><span class="visually-hidden">Distance unit</span><select name="unit"><option>km</option><option>mi</option></select></label>
        </div>
        <label class="wide">Features <small>Separate with commas or new lines</small><textarea name="features" maxlength="850" rows="3" placeholder="Heated seats, backup camera, sunroof"></textarea></label>
        <label>City or area<input name="city" maxlength="90" placeholder="Barrie, ON"></label>
        <label>Dealership<input name="dealer" maxlength="120" placeholder="Your dealership"></label>
        <label class="wide">Additional details<textarea name="notes" rows="2" maxlength="1600" placeholder="Add verified service history, condition or disclosures."></textarea></label>
      </div>
      <button type="submit" class="site-button jump-draft">View my listing <i class="bi bi-arrow-down" aria-hidden="true"></i></button>
    </form>
    <div class="listing-output" id="listing-output">
      <div class="builder-bar"><h2>Listing preview</h2><span id="draft-count"></span></div>
      <fieldset class="listing-format"><legend class="visually-hidden">Listing format</legend>
        <label><input type="radio" name="style" value="details" checked><span>Detailed</span></label>
        <label><input type="radio" name="style" value="short"><span>Short</span></label>
      </fieldset>
      <div class="draft-empty" id="draft-empty"><i class="bi bi-card-text" aria-hidden="true"></i>
        <p>Enter a vehicle to see your ad here.</p>
        <button type="button" class="tool-text-button" id="draft-example">Try a sample RAV4</button>
      </div>
      <textarea id="draft-copy" readonly rows="11" aria-label="Generated car listing" hidden></textarea>
      <p class="tool-error" id="draft-error" role="status" hidden></p>
      <button type="button" id="copy-listing" class="site-button" disabled><i class="bi bi-copy" aria-hidden="true"></i> Copy listing</button>
      <p role="status" id="draft-status" class="tool-help"></p>
      <p class="tool-help"><i class="bi bi-lock" aria-hidden="true"></i> Your details stay in this browser. Nothing is posted.</p>
    </div>
  </section>
  <noscript><p>Enable JavaScript to create and copy your vehicle description.</p></noscript>
  <section class="tool-explainer"><div><h2>What should a car ad include?</h2><p>Lead with the year, make, model, trim, asking price and mileage. Add a few verified features, the location and how to arrange a viewing. Check the wording before you publish.</p></div>
  <div><h2>Preparing more than one listing?</h2><p>Look up specifications with the <a href="/tools/vin-decoder/">VIN decoder</a>. For a whole lot, <a href="/products/postiqo-publisher/#description-templates">Publisher templates</a> reuse your wording and fill in the details for each car.</p></div></section>
  ${faq([
    ['How can I use the text on Facebook Marketplace?', 'Choose Detailed or Short, then select Copy listing. Paste it into the vehicle description, check the details and add your own photos. You control when the ad goes live.'],
    ['Does the generator invent options or condition claims?', 'The generator uses the details you enter and a standard invitation to contact you. It does not assume a warranty, accident history, financing or certification.'],
    ['Can I write an ad for a U.S. vehicle?', 'Yes. Choose USD and miles for a U.S. listing, or CAD and kilometres for a Canadian one. These choices label your numbers without converting them.'],
    ['Do I need a Postiqo account?', 'No. This description generator is free. It runs in your browser and sends no vehicle details to Postiqo.']
  ])}${cta}`;
}
